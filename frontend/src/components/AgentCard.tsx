import type { Agent, AgentStatus } from '../types/agents'

type AgentCardProps = {
  agent: Agent
  status: AgentStatus
}

const toneLabel = {
  positive: 'Bullish',
  neutral: 'Neutral',
  caution: 'Risk check',
}

export function AgentCard({ agent, status }: AgentCardProps) {
  const isError = status === 'error' || Boolean(agent.error)
  const effectiveStatus: AgentStatus = isError ? 'error' : status

  const finding =
    effectiveStatus === 'idle'
      ? 'Awaiting a research run.'
      : effectiveStatus === 'running'
        ? 'Gathering sources and testing its hypothesis…'
        : effectiveStatus === 'error'
          ? (agent.error || agent.finding || 'Agent encountered an error.')
          : agent.finding

  return (
    <article className={`agent-card ${effectiveStatus}`}>
      <div className="agent-card-top">
        <div>
          <h3>{agent.name}</h3>
          <p>{agent.specialty}</p>
        </div>
        <span className={`pill ${effectiveStatus === 'error' ? 'error' : agent.tone}`}>
          {effectiveStatus === 'complete'
            ? toneLabel[agent.tone]
            : effectiveStatus === 'error'
              ? 'Failed'
              : effectiveStatus}
        </span>
      </div>
      <p className="finding">{finding}</p>
      {effectiveStatus === 'complete' && (
        <div className="confidence">
          <span>CONFIDENCE</span>
          <b>{agent.confidence}%</b>
          <i style={{ width: `${agent.confidence}%` }} />
        </div>
      )}
      {effectiveStatus === 'error' && (
        <p className="subtle" style={{ marginTop: '8px', color: '#f87171', fontSize: '11px' }}>
          Research degraded · Excluded from synthesis
        </p>
      )}
    </article>
  )
}
