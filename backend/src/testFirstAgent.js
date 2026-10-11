require('dotenv').config()
const { getMarketData } = require('./data/marketDataService')
const { runSpecialistAgent, specialistAgents } = require('./services/analysisService')

async function testFirstAgent(ticker = 'TCS') {
  console.log('='.repeat(60))
  console.log(`TESTING FIRST AGENT ALONE WITH OLLAMA`)
  console.log('='.repeat(60))
  console.log(`Provider: ${process.env.LLM_PROVIDER}`)
  console.log(`Model:    ${process.env.OLLAMA_MODEL}`)
  console.log(`URL:      ${process.env.OLLAMA_URL || 'http://localhost:11434/api/chat'}`)
  console.log(`Ticker:   ${ticker}`)

  const firstAgent = specialistAgents[0]
  console.log(`\nTarget Agent: [${firstAgent.id}] ${firstAgent.name} (${firstAgent.specialty})`)
  console.log(`Agent Instruction: "${firstAgent.instruction}"`)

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

  console.log(`\n2. Invoking Market Agent with Ollama...`)
  const startTime = Date.now()
  try {
    const result = await runSpecialistAgent(firstAgent, ticker, marketData)
    const elapsedSeconds = ((Date.now() - startTime) / 1000).toFixed(2)
    console.log(`\nAgent Execution Successful in ${elapsedSeconds}s! Result:`)
    console.log(JSON.stringify(result, null, 2))
    return result
  } catch (error) {
    console.error(`\nAgent Execution Failed:`, error.message)
    throw error
  }
}

const tickerArg = process.argv[2] || 'TCS'
testFirstAgent(tickerArg)
  .then(() => {
    console.log('\n Test completed successfully.')
    process.exit(0)
  })
  .catch((err) => {
    console.error('\n Test failed with error:', err)
    process.exit(1)
  })
