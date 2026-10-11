require('dotenv').config()
const { getMarketData } = require('./data/marketDataService')
const { runSpecialistAgent, specialistAgents } = require('./services/analysisService')

async function testAgent(agentIndex = 1, ticker = 'TCS') {
  const agent = specialistAgents[agentIndex]
  if (!agent) {
    throw new Error(`Agent at index ${agentIndex} not found. Available agents: 0 to ${specialistAgents.length - 1}`)
  }

  console.log('='.repeat(60))
  console.log(`TESTING AGENT ${agentIndex + 1}: ${agent.name} (${agent.id.toUpperCase()})`)
  console.log('='.repeat(60))
  console.log(`Provider: ${process.env.LLM_PROVIDER}`)
  console.log(`Model:    ${process.env.OLLAMA_MODEL}`)
  console.log(`URL:      ${process.env.OLLAMA_URL || 'http://localhost:11434/api/chat'}`)
  console.log(`Ticker:   ${ticker}`)

  console.log(`\nTarget Agent: [${agent.id}] ${agent.name} (${agent.specialty})`)
  console.log(`Agent Instruction: "${agent.instruction}"`)

  console.log(`\n1. Fetching market data for ${ticker}...`)
  const marketData = await getMarketData(ticker)
  console.log(`Market data fetched:`, {
    symbol: marketData.symbol,
    available: marketData.available,
    price: marketData.price,
    changePercent: marketData.changePercent ? marketData.changePercent.toFixed(2) + '%' : null,
    rsi: marketData.technicals?.rsi ? marketData.technicals.rsi.toFixed(2) : null,
    source: marketData.source,
  })

  console.log(`\n2. Invoking ${agent.name} with Ollama...`)
  const startTime = Date.now()
  try {
    const result = await runSpecialistAgent(agent, ticker, marketData)
    const elapsedSeconds = ((Date.now() - startTime) / 1000).toFixed(2)
    console.log(`\nAgent Execution Successful in ${elapsedSeconds}s! Result:`)
    console.log(JSON.stringify(result, null, 2))
    return result
  } catch (error) {
    console.error(`\nAgent Execution Failed:`, error.message)
    throw error
  }
}

// Arguments: node src/testAgent.js [agentNumberOrIndex] [ticker]
// e.g. "node src/testAgent.js 2 TCS" -> agent 2 (index 1: Fundamental Agent)
const agentArg = process.argv[2] !== undefined ? parseInt(process.argv[2], 10) : 2
const agentIndex = agentArg >= 1 ? agentArg - 1 : 1
const tickerArg = process.argv[3] || 'TCS'

testAgent(agentIndex, tickerArg)
  .then(() => {
    console.log('\n Test completed successfully.')
    process.exit(0)
  })
  .catch((err) => {
    console.error('\n Test failed with error:', err)
    process.exit(1)
  })
