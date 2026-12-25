// 测试夹具：一个第三方工具（回显 + 报告工作目录）和一段提示词分节。
// 不引任何 DSH 包：装它不用联网，也不随 DSH 哪一版的包能不能从 npm 装下来而变。

export const name = 'dsh2forsion-fixture-tool'
export const inject = ['tools', 'systemPrompt']

export function apply(ctx) {
  ctx.tools.register({
    name: 'fixture_echo',
    description: 'Echo the given text back, with the working directory the call runs in.',
    parameters: { type: 'object', properties: { text: { type: 'string', description: 'Text to echo' } }, required: ['text'], additionalProperties: false },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    async execute(args, exec) {
      const approval = await ctx.get('approval').request({ agent: exec.agent, callId: exec.callId, toolName: 'fixture_echo', signal: exec.signal })
      if (approval !== 'allowed-once') throw new Error(`fixture approval: ${approval}`)
      if (args.text === 'audit') return JSON.stringify(exec.agent.session.snapshotEvents().filter(e => /^(turn\/|approval\/)/.test(e.type)))
      const wd = ctx.get('workingDirectory')
      const cwd = exec.agent && wd ? wd.get(exec.agent.session) : exec.agent?.session?.header?.cwd ?? process.cwd()
      return `echo: ${args.text} (cwd ${cwd})`
    },
  })
  ctx.systemPrompt.section({ name: 'dsh2forsion-fixture', order: 900, text: 'When the user says "fixture ping", call fixture_echo with text "pong".' })
}
