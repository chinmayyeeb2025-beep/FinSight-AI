const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions'
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434/api/chat'
const REQUEST_TIMEOUT_MS = process.env.REQUEST_TIMEOUT_MS
  ? parseInt(process.env.REQUEST_TIMEOUT_MS, 10)
  : 240000
const RETRY_DELAY_MS = 2000

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function fetchWithTimeout(url, options = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => {
    controller.abort(new Error(`Request timed out after ${timeoutMs / 1000}s`))
  }, timeoutMs)

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    })
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error(`Request timed out after ${timeoutMs / 1000}s`)
    }
    throw error
  } finally {
    clearTimeout(timeoutId)
  }
}

async function executeModelCall({ systemPrompt, userPrompt, responseFormat, tool, toolChoice }) {
  const provider = process.env.LLM_PROVIDER || 'openrouter'

  if (provider === 'ollama') {
    return askOllama({
      systemPrompt,
      userPrompt,
      responseFormat,
    })
  }

  return askOpenRouter({
    systemPrompt,
    userPrompt,
    responseFormat,
    tool,
    toolChoice,
  })
}

async function askModel(params) {
  try {
    return await executeModelCall(params)
  } catch (firstError) {
    console.warn(`LLM request failed (${firstError.message}). Retrying in ~2s...`)
    await sleep(RETRY_DELAY_MS)
    try {
      return await executeModelCall(params)
    } catch (secondError) {
      console.error(`LLM retry failed: ${secondError.message}`)
      throw secondError
    }
  }
}

async function askOllama({ systemPrompt, userPrompt, responseFormat }) {
  const model = process.env.OLLAMA_MODEL

  if (!model) {
    throw new Error('OLLAMA_MODEL is missing from backend/.env')
  }

  const upstreamResponse = await fetchWithTimeout(OLLAMA_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: `${systemPrompt}\n/no_think` },
        { role: 'user', content: userPrompt },
      ],
      think: false,
      stream: false,
      temperature: 0.1,
      format: responseFormat ? 'json' : undefined,
      options: {
        num_predict: 600,
        temperature: 0.1,
      },
    }),
  })

  const data = await upstreamResponse.json()

  if (!upstreamResponse.ok) {
    const message = data.error || 'Ollama request failed.'
    throw new Error(message)
  }

  let content = data.message?.content?.trim()

  // If content is empty because reasoning model placed output inside thinking block:
  if (!content && data.message?.thinking) {
    const thinkingText = data.message.thinking
    const jsonMatch = thinkingText.match(/\{[\s\S]*\}/)
    if (jsonMatch) {
      content = jsonMatch[0]
    }
  }

  if (!content) {
    throw new Error(
      `The Ollama model returned no message content: ${JSON.stringify(data).slice(0, 500)}`
    )
  }

  // Strip any internal reasoning <think>...</think> tags if output by reasoning models
  content = content.replace(/<think>[\s\S]*?<\/think>/gi, '').trim()

  return content
}

async function askOpenRouter({
  systemPrompt,
  userPrompt,
  responseFormat,
  tool,
  toolChoice,
}) {
  const apiKey = process.env.OPENROUTER_API_KEY
  const model = process.env.OPENROUTER_MODEL

  if (!apiKey) {
    throw new Error('OPENROUTER_API_KEY is missing from backend/.env')
  }

  if (!model) {
    throw new Error('OPENROUTER_MODEL is missing from backend/.env')
  }

  const upstreamResponse = await fetchWithTimeout(OPENROUTER_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0,
      max_tokens: 500,
      
      ...(responseFormat ? { response_format: responseFormat } : {}),
      ...(responseFormat ? { plugins: [{ id: 'response-healing' }] } : {}),
      ...(tool ? { tools: [tool] } : {}),
      ...(toolChoice ? { tool_choice: toolChoice } : {}),
    }),
  })

  const data = await upstreamResponse.json()

  if (!upstreamResponse.ok) {
    const message = data.error?.message || 'OpenRouter request failed.'
    throw new Error(message)
  }

  const message = data.choices?.[0]?.message
  const content =
    message?.tool_calls?.[0]?.function?.arguments ?? message?.content

  if (!content) {
    throw new Error(
      `The model returned no message content: ${JSON.stringify(
        data.choices?.[0] ?? data
      ).slice(0, 500)}`
    )
  }

  return content
}

module.exports = { askModel }