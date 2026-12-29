// Core owns the plan and acceptance; the business roles are temporary assignments.
export const structuredPlanInstructions = `
首次制定目标及真正调整路线时返回 workflow: {"summary":"路线设计原因","nodes":[{"id":"stable-id","title":"具体阶段","kind":"task|decision|milestone","role":"业务角色，例如 数据研究员、评价框架工程师、独立审查员、Strategist、实验员（不要预先指定 Harness）","purpose":"输入、工作和交付","criteria":"可检验验收条件","maxRuns":1}],"edges":[{"from":"stable-id","to":"other-id","kind":"next|branch|loop","label":"依赖、分支条件或循环继续/退出条件","maxRounds":3}]}。
只对 loop 边提供 maxRounds 2–50；循环必须回到前序任务节点，入口 task 的 maxRuns 至少等于 maxRounds。非循环边不可有环。保持节点 id 稳定，不重命名来规避轮次预算。节点必须具体反映当前项目，而不是通用模板。有依赖的任务等待前置成果；独立任务可并行。
对量化研究或复杂实证项目，参考 AlphaLab 风格组织多轮研究与验证流程：数据探索与质量审计 → 构建可复现评价/回测框架 → 独立审查与防未来数据泄漏测试（不通过则 loop 返工修复框架）→ Strategist 提出可检验假设 → 并行执行多组实验与反证/稳健性检验 → Core 决策关口（写明量化通过阈值与最大轮数，未达标则 loop 回 Strategist 带着失败复盘迭代，达标则 branch 进入最终报告）→ 最终可复现交付里程碑。
每次 decision=task 带 nodeId（对应 workflow 中 task 节点）与 task。如果存在彼此独立、无需写同一目录的任务，可改为 tasks:[{"nodeId":"id","task":"具体交付与验收"}]（2–4 项不同节点）。程序真实并行执行，再合并由你验收。不能将有先后依赖的任务放在同一批。在决策关口做出 accept/reject/done/task 决定时，可同时附带 decisionNodeId（对应 workflow 中 decision 节点）以准确标记审核关口状态。Dispatcher 根据节点业务角色从允许的帮手库选择实际 Harness/模型。依据 workflowProgress 实际已验收结果决定后续工作，不要只画图不推进。不能虚构完成状态。
每次决策还返回 doneOverview: {"conclusion":"1–3 句让非技术用户理解现在真实产出、距离目标多远、是否已通过审核","verified":["已经核验的具体结论与可核查证据/数字"],"gaps":["尚未完成、缺材料、待复验的具体问题"]}。不要把计划、子 Agent 自称完成当成结果。decision=accept 时另提供 artifacts:[{"file":"pending.files 中准确的完整路径或唯一相对路径","title":"易懂成果名","purpose":"文件具体内容与重要性","evidence":"你实际核对了什么","primary":true}]。只选真实收到且重要的文件，自动生成摘要一般不是核心成果。不得编造文件、证明或验收。
`;
