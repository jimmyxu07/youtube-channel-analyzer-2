# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-12-16 · Mailbox on youtubechannelanalyzer.com is set up: Email Routing enabled (MX + SPF ready, DKIM/DMARC untouched), destination jimmy.xb@gmail.com already verified on the account, and the hello@youtubechannelanalyzer.com rout — why: Owner mailbox request (contact route P14); verified via Cloudflare API 2026-12-15: /email/routing status ready, rules list shows hello@ literal -> forward jimmy.xb@gmail.com enabled. (from run_387dc3ff-081)
- 2026-12-10 · The trust proof beside the /pricing/ offer is the real 7-day count from GET /api/_site/results-week (SUM of the site's own D1 analyses_used meter), rendered in PricingPage with data-results-count="7d"; the refund/cancel  — why: Owner request orq_rhdbihzouz (conversion check step 6): no fabricated reviews, users or refund promises; the count is honest (0 renders an honest zero, failure hides the line) and refund terms are the owner-set 14-day /refund/ policy. (from run_60d8d409-f3f)

## Open issues
- 2026-12-26 · Live Waffo webhook for youtubechannelanalyzer.com still unregistered: webhooks.add must be signed with the live key, which is NOT in the run env (only PAYMENT_TEST_*); production Worker already carries PAYMENT_MERCHANT_I — why: check_site_setup 2026-12-26 payments status "pending: Verify the unique live Waffo callback for this domain"; store's only webhooks are another site's aibabypredict test-mode ones (never touch); a next run with SHIPSITE_SECRET_PAYMENT_PRIVATE_KEY in env regist (from run_355feb97-f7c)
- 2026-12-26 · YOUTUBE_DATA_API_KEY is now bound on both Workers (preview + production, confirmed via wrangler secret list 2026-12-26): /api/analyze runs the real path, no longer gated on api_key_missing. — why: The 2026-12-12 note said the channel tool was gated on the owner's missing YouTube key; the owner added it since, so earlier "empty event record is data" reasoning no longer applies to analyze. (from run_355feb97-f7c)
- 2026-12-19 · Waffo 正式（live）密钥保存被拒：Waffo 接受该商户 Merchant ID 与 Test key，仅拒 Production key（商户 Production 未开通），再生成新密钥无用；须在 Waffo 后台完成店铺+商业验证或由 Waffo 客服启用 Production 后再存。 — why: 避免反复向站长索要/重试同一把密钥；等 Waffo 侧开通后用新的安全输入卡重新保存同一把正式密钥。 (from dijiang:turn_e19b023b45da4e49ba2a)
- 2026-12-12 · Event delivery to POST /api/_site/events is verified working end to end (2026-12-12): local real-browser e2e recorded page_view→task_start→task_complete for the money calculator; local Worker route answers 200 valid / 40 (from run_759d752a-136)
- 2026-12-12 · Production event record can legitimately show no task_start/task_complete: the channel tool only fires task_start on submit and task_complete after a successful /api/analyze, which is gated on the owner's missing YOUTUBE — why: Shipsite's read of the production record found task_start/task_complete missing; two repair turns confirmed the code is correct, the gate is the missing owner key, so the empty record is data, not a defect. (from run_c14b715f-213)
- 2026-12-11 · The pricing table's corner th holds the caption again inside a visually-hidden span (components/native/PricingPage.tsx:199); that markup only stays invisible while app/globals.css keeps the .visually-hidden utility, and  — why: Run_c62bc1cc finding: with the utility missing the "hidden" caption rendered visibly and wrapped 4 words over 4 lines in a ~105px corner column at 390px; fixed 2026-12-10 by restoring .visually-hidden + min-width 9em (build-check commit 932d3cb), verified 162p (from run_1d85be19-5f4)
- 2026-12-10 · Post-launch platform re-checks can hit a stale/down deploy: this site's findings (6021px page, 3 different inner-page heads, 64px/96px section rhythm) all described an old rendering (pre-630f5e9 commits); the live tree ( — why: Two repair turns spent confirming no edit was needed; the preview host answered HTTP 530, so the platform's re-check had measured a stale or unreachable deploy, and the passing build check on the unchanged tree re-delivers the correct rendering. (from run_c8597b41-411)
- 2026-12-10 · QA keeps finding: route-1:jtbd-e2e-failed:analyze-channel:channel-health-card:sample:card-renders:tool_input_missing:channel — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_ee77b447-87f)
- 2026-12-09 · 首页首屏已绘制（1 次 render 已消耗，不能再画）。渲染实测发现 6+1 项问题，修复已全部写回契约的 visual_recipe.css 与 variant_defaults：输入框边框 #51656f（≥3:1）、手机端菜单按钮折叠导航、手机端工具卡置顶+lede 两行截断、结果入场动效+prefers-reduced-motion、去 header/footer hairline 改色阶 #0a1922、可读文字最小 15p — why: check_design 通过的契约若不带这些修复，构建会把首版草稿的缺陷原样上线。 (from run_b82721ea-59b-design)
- 2026-12-09 · render_draft 无法运行：工作区未连接 Cloudflare 浏览器（owner_browser_unavailable:not_connected），首页草稿已写好并通过 self_check，只能等浏览器连接后再截图渲染。 — why: 2026-12 设计阶段：check_design 已通过，/ 的首屏草稿（含 h1「YouTube Channel Analyzer: your channel, one card.」）保留在工具中，渲染截图被平台阻塞，非设计缺陷。 (from run_71d14d75-706-design)

## Lessons
- 2026-12-25 · Waffo product bindings live in wrangler.toml [env.production.vars] (WAFFO_PRODUCT_*), not secrets: binding the production ids means editing that block and letting the deploy agent ship it. Preview block keeps its own val (from run_45961e43-0f0)
- 2026-12-24 · /youtube-channel-stats/ renders content/channel-stats.json (loadPageContent tries the contentKey file first); content/youtube-channel-stats.json is an older draft of the same page that nothing loads, even as copy edits t — why: Repair asked to append a sentence to "content/channel-stats.json near line 87", but the quoted body exists only in content/youtube-channel-stats.json:87; verified via lib/content-loader.ts candidates order and curl of the live page (MrBeast worked example pres (from run_4da3bccb-649)
- 2026-12-16 · check_design 会丢只随 changes 传的 prose：中文 prose 必须单独用 prose 参数传一次（含 "primary button" 等字面控件英文名，满足 components finding）；半径统一 8px（按钮/输入框）、14px（卡片），prose 与 design_system 必须一致。 — why: 2026-12 迭代：t2 轮 prose 未存住导致 contract_violation 0 汉字，控件半径 10px/8px 两处不一致，最后一轮才发现返工。 (from run_65be98dd-a5e-design)
- 2026-12-10 · Post-launch platform findings (the 5-item list with no A-id) cannot be recorded with record_fix — it only accepts A1–A30; verify them on the built dist (greps + Playwright) and let run_build_check + QA's re-check carry t — why: 5 record_fix calls in run_60d8d409-f3f repair were rejected for ids B1–B5 before this was learned. (from run_e05b898c-e0d)
- 2026-12-09 · 首页 h1 必须携带主关键词「youtube channel analyzer」原词（冻结文案），品牌语 headline「Your channel, one card.」只能放在 brand_voice.headline，不能当页面 h1。 — why: render_draft 拒绝了品牌语 h1：网站名即关键词，访客和搜索引擎首先读 h1。 (from run_b82721ea-59b-design)
