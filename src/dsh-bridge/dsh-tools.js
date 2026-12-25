// DSH 工具注册表的两代接口。
//  - 0.2.2 系列：`ctx.tools.schemas(scope)` 直接给模型看得见的那份；执行由 executor 管（有 selectExecutor）。
//  - 0.2.3 起：executor 换成根注册表（setRoot），`schemas()` 没有了，`getAll(scope)` 给的是完整定义（带执行函数），
//    这里只取 Tangu 用得到的三个字段。DSH 的 `deferLoading`（先不给模型看定义，用到再载入）不带过去：Tangu 没有这一步，工具一律直接给。
// 两代的 `execute` 都收一批调用（ToolBatchInput）；0.2.1 是一次一个。

/** 这一层（agent；不给 = 全局）的工具：名字、说明、参数。 */
export function toolSchemas(tools, agent) {
  if (typeof tools.schemas === 'function') return tools.schemas(agent)
  return tools.getAll(agent).map(({ name, description, parameters }) => structuredClone({ name, description, parameters }))
}

export async function executeTool(tools, { callId, name, args, signal, agent }) {
  if (typeof tools.setRoot !== 'function' && typeof tools.selectExecutor !== 'function') {
    return tools.execute({ callId, name, arguments: args ?? {}, signal, ...(agent ? { agent } : {}) })
  }
  const out = await tools.execute({ calls: [{ type: 'tool-call', id: callId, name, arguments: JSON.stringify(args ?? {}) }], signal, ...(agent ? { agent } : {}) })
  const hit = out?.results?.find(r => r.callId === callId) ?? out?.results?.[0]
  if (!hit) throw new Error('DSH returned no result for the tool call')
  return hit.result
}
