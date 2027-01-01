# Safety audit

This register covers executable JavaScript, TypeScript, Svelte, Solidity, HTML and MDX under `apps/`, `docs/`, `scripts/` and `.smithers/workflows/`. The unit of review is the complete file, including state writes, allocations and external calls. Generated output, installed packages, declaration files, E2E fixtures, and named test and benchmark modules are outside the production inventory. Package installation, CI administration and upstream implementation internals are outside this review.

Each heading gives the evidence for its stated property. **[FV]** denotes a formal proof, **[FUZZ]** a generated-input suite, **[TEST]** an executable regression or integration check and **[ARG]** a source-review argument. A tier applies only to the property described in that section.

Run `python3 scripts/check-safety-audit.py` after a change. It discovers source files independently and compares complete SHA-256 digests, including filenames and membership. For drift, review the diff and its evidence, then copy the reviewed rows from `--inventory`. CI rejects missing, stale and duplicate rows.

### [TEST] ABI lookup

The POST handler selects RPC providers, explorer endpoints and environment-key slots from the server chain registry. The browser sends a chain ID and address. The route tests substitute each loader and cover known, explorer-less and unknown chains without network access.

| Source | SHA-256 |
| --- | --- |
| `apps/next/src/app/api/abi/route.ts` | `965c04d9b5093726c62ecd25a3d7d4ca8fe3609a9dbd283e9b5479d91f340ecb` |
| `apps/next/src/lib/whatsabi.ts` | `a1f5ceead3932198f10a7ad447d100effffeba4325300cd22972552c5b0cc5f2` |

### [ARG] Provider and transaction persistence

Zustand stores persist chain selection, transaction history, styles and config in browser storage through a browser-only storage accessor. The provider store also creates forked clients. A fresh client stages its own writes until it is ready and its chain ID matches. Only the current client for a chain in this tab can persist later writes. The browser storage keys are shared across tabs. The provider tests cover delayed writes, offline forks, mismatched IDs, a failed cache write and history isolation. Stored transaction results can contain addresses, calldata and logs. Origin-local storage is readable by scripts served from that origin.

| Source | SHA-256 |
| --- | --- |
| `apps/next/src/lib/constants/providers.ts` | `5864806908852c6c5dd73e690bbb780cdfcb11a9f4be25e2962cb5c2d6eca2f5` |
| `apps/next/src/lib/local-storage.ts` | `531f00d95aa2f59fa69b9246b03d05140afdae538071df1c96591d5dcc29b3ab` |
| `apps/next/src/lib/store/fork-storage.ts` | `090b1bd1ed9cf53b4d60c09d8f393d335d2c34da3b8983f5ec45397410940288` |
| `apps/next/src/lib/store/use-config.ts` | `da075b786d5c1b84981cf05883480437672dc5279618f17454306cab7fb09ff4` |
| `apps/next/src/lib/store/use-provider.ts` | `c1a0096389763d90ca6bb083c1032bd684d10c1abf8f7207c45f037d7c760904` |
| `apps/next/src/lib/store/use-styles.ts` | `47463efbd66e015c5ce8659ef9e4bbced0094a6b48b272d1b07d0e5559fc40c0` |
| `apps/next/src/lib/store/use-tx.ts` | `5f2c1e02bf5c64b4f345c320c1b4f071dd697ef3f8d6d20ed7bba93e741c4bc9` |

### [ARG] Simulated calls and chain selection

The account, caller, arbitrary-call and ABI table views pass form values to the selected memory client and update transaction history. Selection controls can skip balance checks for simulations. Fork chain clears only the selected history after the replacement client is ready. Results and reverts are presented to the user. The search field reads the clipboard only on a Paste click. The same address validation runs for typed and pasted values. A denied read leaves the field unchanged. Search submits by click or Enter only after address validation and initialization. Paste and Try with an example are separate actions.

| Source | SHA-256 |
| --- | --- |
| `apps/next/src/components/core/about.tsx` | `d0318eed6aaa1b985e4e58e7f740b624a3833729c8ea2747e7155d19e64644fd` |
| `apps/next/src/components/core/account-state.tsx` | `43583b0ecb6a4ad9739ca9818f5ba51b0edcedbf736861f7ff9f647f60ab9ea5` |
| `apps/next/src/components/core/arbitrary-call.tsx` | `d60b27dad2e194dca2d5e04c788966d20bfbce5adce584afde8abbf36aac9552` |
| `apps/next/src/components/core/example.tsx` | `b58e8797e84a570ef339d3ce77a9e7a9063304a4842c531736ff7ba2e786c3e3` |
| `apps/next/src/components/core/header.tsx` | `25af6c5e0fbfc51bd3f0dcf86c3e3cb0fa2bd7303377cfa269c99c87e3636722` |
| `apps/next/src/components/core/interact.tsx` | `691ebe910bdd0b8ee74f1231cdce1203a1fab500bf6acfcaec6ab54cb4197a5a` |
| `apps/next/src/components/core/interface/index.tsx` | `f206d55f13955de64613d2e7ac4517271bb5db4d12ee40a76c0f2c434770f99f` |
| `apps/next/src/components/core/interface/table.tsx` | `ca8c80a1a8575b9376e4b3f1c75c1f8a3a517884cfd680577165eeb997e19350` |
| `apps/next/src/components/core/search-bar.tsx` | `f76db8068e3206a4b7116d753dc6dbbde6bd4462b5846ce8e7b02e7770d09686` |
| `apps/next/src/components/core/selection/caller.tsx` | `1de5b2f2127edbbc428dde32635094c2d11380e2510b439362e82f55e1477002` |
| `apps/next/src/components/core/selection/chain.tsx` | `e9f9f1e7671bf6a8f9138883a920939e8b7a97ac737255aec97edca0dd310b05` |
| `apps/next/src/components/core/selection/skip-balance.tsx` | `6717e1e15b842c17d8affcf5f12c0982321c5dc2835cb7547a0629b0e65eedc9` |
| `apps/next/src/components/core/tx-history/collapsible-mobile.tsx` | `a90accc354bedc8bc3fd463e9acb3c16b49ce7df279ca7d0b0f5c4ca76c65ecd` |
| `apps/next/src/components/core/tx-history/index.tsx` | `1e5dd32f29331e1cd84facc5254e06adf40a22ff751ba1f4976faaa04281f44d` |
| `apps/next/src/components/core/tx-history/table.tsx` | `a53bd302f0bae4672a573b747daaae8ca24c7c247e5b636ced792e95c1b22c38` |

### [ARG] Browser worker and compiler

SolEditor exchanges source and request IDs with a module worker. SolcWorker parses the message with Zod and compiles a single source offline with the bundled solc 0.8.39 WebAssembly module. The worker disables import callbacks and resets compiler allocations after each request. Source size and compilation time are caller-controlled. The editor matches replies by request ID, removes listeners on completion, cancellation or worker error, and renders compiler output as read-only text. A failed worker rejects subsequent drafts immediately. Switching panels preserves the draft. Unmounting the editor terminates the worker.

| Source | SHA-256 |
| --- | --- |
| `apps/vite/src/SolEditor.tsx` | `a43baba10254bfe75c88a1d46e5377b6c607955f8410735160cc4050c93aa450` |
| `apps/vite/src/SolcWorker.ts` | `7c69adf1582640776a0f998ef4743cfde0abf57dc836f3a9a714a33448c76c99` |
| `apps/vite/src/hooks/useDebounce.ts` | `1b809c082a0a5c37a25e32bfc72d78a800e70bdcc8b5e327fbbd2b2beeb2cdc1` |

### [ARG] User-authorized deployment and wallet writes

The Foundry script reads the deployer key from its process environment and broadcasts a deployment. The Wagmi panels mount only for a connected wallet on chain 420. Reads, event subscriptions, writes and receipt checks use that chain. Mint requires a click and is disabled while the wallet or transaction is pending. The balance refreshes after confirmation.

| Source | SHA-256 |
| --- | --- |
| `apps/vite/script/Deploy.s.sol` | `135a71f861c3c11bf3f356852811ee6f42397969b08182fa26febcd5c12d75f0` |
| `apps/vite/src/wagmi/MintNetwork.tsx` | `788051a84163c8a39c3417c866985ef3f1101869f5ac8f462bcc455c88a82bdd` |
| `apps/vite/src/wagmi/WagmiWrites.tsx` | `f41defc4f13e50fce1acd103182dccc687d9b764820379fb2c998ff8217d53e8` |

### [ARG] Contract state

The ERC721 examples update token IDs and ownership through mint calls. Explicit IDs check current ownership before minting. Deployment and calls consume gas on the selected chain. The Pure fixture adds two unsigned integers under Solidity checked arithmetic.

| Source | SHA-256 |
| --- | --- |
| `apps/bun/ExampleContract.sol` | `1eb07eefae82f6325c705b2105590bee253f92850b848a406d2f920b32c87f79` |
| `apps/esbuild/src/ExampleContract.sol` | `51af1d79d9ad3e87cab8957318540e5e2692ff03b11455a4afe31944d1306613` |
| `apps/svelte-ethers/src/contracts/EthersMintExample.sol` | `5178cbdb7c77588e54556daea39c929553f7d6981c21868f2e542a3a8da6f636` |
| `apps/vite/src/contracts/WagmiMintExample.s.sol` | `fc444a9f649a603f8d4987aed914ace43d387e9b5758b7d530e76bf41a73390a` |
| `apps/vite/src/contracts/WagmiMintExample.sol` | `fc444a9f649a603f8d4987aed914ace43d387e9b5758b7d530e76bf41a73390a` |
| `apps/vite/src/vm/Pure.t.sol` | `5616a10d547383d34cf5eb245ca807498b76cd3dac23e87ec1b238a9449e1e51` |

### [TEST] Svelte Ethers mint model

The offline Foundry test checks ownership, balances and total supply over all 4,096 four-call sequences with two callers and four mint choices. A separate case covers transfers and the maximum token ID. The runner uses a temporary copy with a relaxed compiler pragma for OpenZeppelin 5.6.1. These tests leave the deployed contract and its compiler pin unchanged.

| Source | SHA-256 |
| --- | --- |
| `apps/svelte-ethers/test/EthersMintExample.t.sol` | `564407e430a8cbe1e19bbb7eccc537f9f1fd37ff2f62edd7e5ba0e46bdd34ec5` |

### [ARG] Public RPC and wallet integrations

The Bun, esbuild, Svelte and Vite examples use published TEVM, viem, ethers or Wagmi APIs to read chain state, subscribe to events or build forked clients. The interactive examples can contact configured remote RPC endpoints. The Svelte example only reads contract state. Refresh and Retry repeat those reads, updating the displayed supply, owner and balance together after success.

| Source | SHA-256 |
| --- | --- |
| `apps/bun/readContract.ts` | `cc5ad5b0a2251911175bbde39b64e28552f4412337143013bc8851212725500d` |
| `apps/esbuild/src/addresses.js` | `ffe86c7c93435be100350a6747eac328c7555cd38c98d3c9d3583c811fb919d3` |
| `apps/esbuild/src/constants.js` | `d36c29085749dd90145469025bf647024e9856911cded545a4ef2c9704f0f0a9` |
| `apps/esbuild/src/index.js` | `f00d944ed6bad822e1fc76f5a9e037197234d58542f9b5ec7de895a75c0fc4d6` |
| `apps/esbuild/src/ownerOf.js` | `4199b3adabf3cb018343b1496dfdb03e5e6233bdd8392f9e2e0e47fc6a13ba99` |
| `apps/svelte-ethers/src/addresses.ts` | `918d63df73a86cfe305982074b765270de0d19586e77946f8500096494439ec4` |
| `apps/svelte-ethers/src/lib/index.js` | `4beec0ade3bea5be651939b305bccf69d48506c74eda0a1a50a0dd6c79c4e91a` |
| `apps/svelte-ethers/src/routes/+page.svelte` | `65f1fbf9a340d8b226c1d127e76b66dfefbc52adfc4da46ef66c2bfe835166a5` |
| `apps/vite/src/EthersExample.tsx` | `ccca7dc23e334e043a99ffaef31e4d795092e899967106a1f91a33c7d57a78bb` |
| `apps/vite/src/vm/Pure.tsx` | `2356bdb53df783b26d3265f1f61b6cafab103555bc137d83f3c8767ca3f78c1a` |
| `apps/vite/src/vm/run.ts` | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |
| `apps/vite/src/wagmi.ts` | `0c7b09016162255518fa0ca3d0e89e1b200660b060ff28e32d3640b20b6a87a2` |
| `apps/vite/src/wagmi/WagmiEvents.tsx` | `252e0d69f1761e9a94993f0ad839096a8bc6739e8a4770012dffed9cacc026ea` |
| `apps/vite/src/wagmi/WagmiReads.tsx` | `3576d517e6fa1af3c3a59640ed2a2eb6a3727f8a6a262cd85a84e9f27778d9ae` |

### [FUZZ] Input formatting and serialization

The adjacent fast-check suites exercise Solidity input conversion and BigInt serialization used in transaction forms and browser output. These tests cover their declared generators.

| Source | SHA-256 |
| --- | --- |
| `apps/next/src/lib/utils.ts` | `6ace591f1e67d30717f33873e006b17a88aff1aa1f19644cc8981376515a5faa` |
| `apps/vite/src/utils/stringify.ts` | `c9169819549f5e29d25b72de918a6e8c9673964b88f25ab08181cc65db3f8400` |

### [TEST] HTTP smoke harness

The web app E2Es spawn production servers on loopback, require HTML markers, and fetch same-origin page assets. The command and environment come from the invoking test runner.

| Source | SHA-256 |
| --- | --- |
| `scripts/smoke-http.mjs` | `285615f4ef07de7ea08bc5b1b36bf8e5212e671c1904a3ccb343789976ba02bd` |

### [FUZZ] Repository validation

The manifest fuzzer feeds synthetic package, config and README data to the validators and requires valid repository inputs and rejected policy mutations. File-system checks read the checkout.

| Source | SHA-256 |
| --- | --- |
| `scripts/fuzz-options.mjs` | `d58b2da5d8dcba61ce37d2df65f87207b9bb1ab4e7705870142192672dad3afa` |
| `scripts/fuzz.mjs` | `dc7ee86f7304a66365f122cd0fa17e4543468b55490e5d35c48481e8fad740c5` |
| `scripts/verify-examples.mjs` | `0ce3a7dd075825ebbe52c40521ad85dc6633a8f79f0061638e5a4b3cec84f857` |

### [ARG] Build and plugin configuration

Build files import published compilers, load Solidity plugins or define framework transforms. They execute with the build environment’s filesystem permissions. Vite reads the installed solc/soljson.js and exposes its browser module to the worker. Next exposes the configured Alchemy application key to the browser to support browser RPC. Explorer API keys are read by the server route. Vocs uses the page path and checked-in frontmatter to emit social titles and a noindex directive for the 404 page. The preview image is a static asset on the documentation site.

| Source | SHA-256 |
| --- | --- |
| `apps/bun/plugins.ts` | `25aec5f8ce2ddce5f2e4b4e7aeaaba0addf856c257eebcd67ff4b48f193a8201` |
| `apps/esbuild/build.js` | `a34fa80cfa6af17522afe45f13cd12b0b4232bbffa3974fcd23a9fff562da82b` |
| `apps/esbuild/plugins.ts` | `25aec5f8ce2ddce5f2e4b4e7aeaaba0addf856c257eebcd67ff4b48f193a8201` |
| `apps/next/next.config.mjs` | `c8cb0528613a3bd87a5eaa5a73dd564d8551fa8576b97e4e8d190db05f2484e3` |
| `apps/next/postcss.config.js` | `5a00a913b09f55e416af35b118a66e982f058ab06add8c26e44f2ad45c0e0e38` |
| `apps/next/prettier.config.js` | `5f9dce6fd3c2f9192cdf33c2f38d1e3a00498040472c1ad7efe2f484e89250e1` |
| `apps/next/src/lib/types/config.ts` | `53af0de02adecd492184609d2fc19d30dcadc1c032727652e1cb02b21f45ae93` |
| `apps/next/tailwind.config.js` | `5581d3bd8e9767d74b7fb09a9cdb801a6a61a84992366952101f361a273b429b` |
| `apps/svelte-ethers/svelte.config.js` | `6be95d2db50276c05cb3b4bad4f677645444014cd7cbfad589af72d9d444193a` |
| `apps/svelte-ethers/vite.config.js` | `a315a79c28f1d61baa8647ca2b6e269575f0a1040e8281eb7cfb8c9867814e51` |
| `apps/vite/vite.config.ts` | `050067f91dcd55edcc5122d4519e2bb95febb3a4c96606bfc9d4b084d3316eb1` |
| `docs/vocs.config.ts` | `ea4777f1f8d2447892b1aae14aae7970acefd95318723b4f72e2cbbb0bc2782f` |

### [ARG] Browser presentation and component state

Next.js routes and components render React values, update form/table state, and in interactive controls schedule timers or write an address to the clipboard. Framework bindings handle DOM rendering. The Vite entry renders the example UI and composes its providers. Next.js selects store fields with shallow equality and uses a consistent server and first client render for viewport-dependent controls.

| Source | SHA-256 |
| --- | --- |
| `apps/next/src/app/address/[account]/page.tsx` | `a886707bb8c41da5484063db0cde9c14c35e4edf08d73af9988252eb78d59ba7` |
| `apps/next/src/app/global-error.tsx` | `77ac51ea0a6fecccd547de057c2997a6d9bad18801fcd245797aa86711809fea` |
| `apps/next/src/app/layout.tsx` | `b964928aa3c159fcc8423b5ca13d45bef749dec15bdaaa2dc7eeb8f743422e48` |
| `apps/next/src/app/loading.tsx` | `d8dede9da3c74de9b5d9b7a2d0e63b3e9f5710ee3c3bbe679266697d9a5f0125` |
| `apps/next/src/app/not-found.tsx` | `63b8dc750da40e76d904a7b416ddb87e9dbeedccf6400d53f8bdaae6056424e0` |
| `apps/next/src/app/page.tsx` | `dd93f1391be97ce1cc047b75caf25fcc1f597c3a77f85a887c9be3a630f4d5ec` |
| `apps/next/src/components/common/currency-amount.tsx` | `6a7df336c3ef0fb4e7af3854e24726edca4f3c861dda7b64e33a5677cc6f83b2` |
| `apps/next/src/components/common/elapsed-time.tsx` | `12f0da4e54629e0821b96605840418a24e28dd8e704dc71dbd9c4bc529f8284b` |
| `apps/next/src/components/common/format-currency.ts` | `9ae2a626db628201d854319c6904458890d0c29a7731333f7987de3eb81edc1f` |
| `apps/next/src/components/common/icons.tsx` | `a7d5110b28ac9729dcebae8303a68a81453582e8628bb1e348618b61d94449f6` |
| `apps/next/src/components/common/nav-bar.tsx` | `7cd1e98b4a185e7eef3f7df95b0777bdeb8a216dd071e44d36fb68943e5bf3ab` |
| `apps/next/src/components/common/shrinked-address.tsx` | `6f68560f8b099b42955f029eef6a3d2adfbd42c04304e0ea641e48e89a52cd08` |
| `apps/next/src/components/common/site-header.tsx` | `409b5e540a54f3362989b9735e3e3e2b812b5f5ba47aeb1a345369f0d47b9b05` |
| `apps/next/src/components/common/theme-toggle.tsx` | `1814c851b8d2f636fd2f341da0f45f3e7bebda9273b2c5e045ffad232bbcd00f` |
| `apps/next/src/components/common/tooltip-responsive.tsx` | `ad792deccbf8f925cbf96a32b15a215db9f429c8024b0c9c1ec44fca7b9457bf` |
| `apps/next/src/components/common/typography.tsx` | `1e45e144c011856647abc83fe1e83d6e112b77886514ad37547a869bd4aeb963` |
| `apps/next/src/components/config/theme-provider.tsx` | `a13139cf8435eca17140ce1b40a70e12b213cfa6fad02ccc8af39acc7859908f` |
| `apps/next/src/components/config/theme-switcher.tsx` | `c0a6bcfeb45282d29d0c9cbb1f2e53ffef81e67e7c1012a798a786557cb218a0` |
| `apps/next/src/components/layouts/base.tsx` | `4607b88cac6bde7e17526d6ad1ed3a4c31111c006a16208e7922be060869b4b5` |
| `apps/next/src/components/layouts/container.tsx` | `22388e6734dbc66ed287dc609ec7562e11bacffe9d21fc3a34a2d3278e24aa70` |
| `apps/next/src/components/templates/combobox-responsive.tsx` | `74800faff87fe2385597b696973931ef3a493bd2e7b3bf7e58a7e34bec1108cb` |
| `apps/next/src/components/templates/table/column-header.tsx` | `11b610d32c718314e080383ff6a4eb3c4d1b2eecbafeac9ee03a024f68ec21f4` |
| `apps/next/src/components/templates/table/data-table-expandable.tsx` | `fdd7c9153005756aeca9384e7373cf607c615db07fc6327f471d3994f00542d9` |
| `apps/next/src/components/templates/table/data-table.tsx` | `0877cab62c57087f8511ad5962d651e570bbc8b25109fa60c7beab50f7c943f8` |
| `apps/next/src/components/templates/table/faceted-filter.tsx` | `2615e064ad762939f36508bd5432dba086a4c75b859fbdf53e5020be186f11eb` |
| `apps/next/src/components/templates/table/pagination.tsx` | `84f8cd8a47402d49daf26987cd6407a9d9629fd0c41f54273b7eb276939e35a2` |
| `apps/next/src/components/templates/table/view.tsx` | `6f3f090b980df59efee9a94e695a7587de93103e9dfe82c47071a172b42ab04e` |
| `apps/next/src/components/ui/accordion.tsx` | `6802363f2a6de3cef33e9bbaf1d10b0567d03eae0dc0b5af67bd6a4d688736de` |
| `apps/next/src/components/ui/badge.tsx` | `8eac2f3d2564ba2739256c9c55c594082b3816f10aac533bf228358f0d240cf5` |
| `apps/next/src/components/ui/button.tsx` | `f63273bd2c954afb8e371402e47abdf64e8459bd9dbc5d63d803e8068ca5c6f9` |
| `apps/next/src/components/ui/collapsible.tsx` | `aedcd10b62404b39d8d5544c01fee90aa7b66e7280bb80a215601ad198a1b8fd` |
| `apps/next/src/components/ui/command.tsx` | `59d980b9ce5d004172b371cc5e3ca77f9afcbd89bfd97a624cffedcf59bb56e4` |
| `apps/next/src/components/ui/dialog.tsx` | `5af54b0c50044ac8259cdb339b71849fb6234e42919d65f62a121667e74ac7b6` |
| `apps/next/src/components/ui/drawer.tsx` | `2b84bfa0e378b958292d77089933428036ca967a2f46c6959a3de2c0f69510af` |
| `apps/next/src/components/ui/dropdown-menu.tsx` | `43d87b1e68ab1b98b09893daa75182c181ffe60b10292f4180af415ffc65cf00` |
| `apps/next/src/components/ui/input.tsx` | `68843b12ccc6543a60b5c34c388446b2c13bdf4480af66f747224f2458765934` |
| `apps/next/src/components/ui/label.tsx` | `dec6e3c633674baf1c0c45bd59d784102ed0beb567348a0771a205cb3f82f401` |
| `apps/next/src/components/ui/popover.tsx` | `c6f397eacc815b30093bfeeea9006f6c3f49c8dbf35c517114cc3431bb266a0f` |
| `apps/next/src/components/ui/scroll-area.tsx` | `e0e5d3d0bab0e67c330e5b98f3146b2e688b1b0106d31fc6644d303a37110421` |
| `apps/next/src/components/ui/select.tsx` | `5d1d079c064da8d660d63a99576da2fac391422e4ffaa40503abdcc784bbc595` |
| `apps/next/src/components/ui/separator.tsx` | `e2d1d358ee020892c21c6610e2391da7311e5a5d3d0c068ff695b983555d881d` |
| `apps/next/src/components/ui/skeleton.tsx` | `ad74e070a47d1e92738cd5e7078679041a18e68fd3a8bdadaae849f00fde04ec` |
| `apps/next/src/components/ui/sonner.tsx` | `e2214bdb702a47443fc2515b86afcefb2c7e432cec1f3895b071724cdfce30a0` |
| `apps/next/src/components/ui/table.tsx` | `441ba9a202fa0c71afab0118baf789b40738bb4e14bc6aa0d1216d5ea1da0cfd` |
| `apps/next/src/components/ui/toggle.tsx` | `b8c633fb0befbc562d25059150997232efe485f98b99c5bed761157eb4f25180` |
| `apps/next/src/components/ui/tooltip.tsx` | `510b0f33b719cc86a48ae532c69c44ee12e31decd57a90c80bcaa01be258ebd9` |
| `apps/next/src/lib/constants/defaults.ts` | `075028b360fe0457b597aaf7aedfa5c8488d11272200bb49d85b47ff1e2c9ada` |
| `apps/next/src/lib/constants/site.ts` | `f384e3cada522af61026ee2f175bdd4df5f2b89467ec75d920cb21235c8d6e85` |
| `apps/next/src/lib/dev.ts` | `24b5bce2dabe448e5e3a9920386d40e28f2c59b6da69a7d6969c2a686db1ff56` |
| `apps/next/src/lib/types/providers.ts` | `8a25965e0cc9fc1f454d1f7bf962d2b6198500a0c6b5a09d2b7c832b2e706498` |
| `apps/next/src/lib/types/templates.ts` | `8243f81845fcf44e86d8886a0c18697fb32f4ab03cb2a0f3cd4f6faef48975a5` |
| `apps/next/src/lib/types/tx.ts` | `9d96f389cc7b05183b19f81a1ac05c230c9591970ac29d07122d34d4bdd35541` |
| `apps/vite/src/App.tsx` | `7ad84a8679bb6abab0be8b7e418c027fe8bfb37e1ef34e66e1c91197d4a9bb6c` |
| `apps/vite/src/addresses.ts` | `1de19fa18753126774902766e23012c4fc85562b3bcdacbb6e30b8f63f98aa76` |
| `apps/vite/src/main.tsx` | `58a4682d6ebd68c940dac7876931f4d307a55b1251b09ebe7b786bb6533477fd` |
| `apps/vite/src/utils/getRandomInt.ts` | `81387b28ca0d39977384e795b0fe9273623fd56c1274b602ad4608797cdf3165` |

### [ARG] Documentation interface

The docs render examples, links and snippets. Copy controls write the selected command to the browser clipboard after user interaction and clear successful feedback on a timer. Unmounting the control cancels the timer. A denied write displays Retry and does not trigger a second write automatically.

| Source | SHA-256 |
| --- | --- |
| `docs/src/components/CodeWindow.tsx` | `3f718ccd8c45e3cb6c41e13d7c73510b2addb5f8cdde1b90e198fa7be5a0eba1` |
| `docs/src/components/CopyCommand.tsx` | `7df4f8e8002f5aed932e379a382486845da55f9ac593c8eb053e00c608a4ffb8` |
| `docs/src/components/ExampleExplorer.tsx` | `3ea1285e3797f363df2939c885063e925fc0b4599f70901b64674a61e12a01c7` |
| `docs/src/components/FeatureGrid.tsx` | `95ea5b99630db6dfe5cfb58de10db6ec0bb029ef21e4694c5df96183cd3aa87a` |
| `docs/src/components/LandingHero.tsx` | `424b9b3215c865cf3f6d371469d5053739cb96dcd828593d4e617d066265bb67` |
| `docs/src/components/SiteSwitcher.tsx` | `a3e07999acf3f24f4fec59e5cc5b13ddcaae201322aa50d6e02d7f679f33377a` |

### [ARG] Quality measurement

Repository instrumentation runs on local example inputs in the test runner. Benchmark timings depend on the runtime and machine.

| Source | SHA-256 |
| --- | --- |
| `scripts/bench-validation.mjs` | `53af89d350ebca804e518a9cac10324936b4c7c7409eb8fbd69bfb344cb2e79b` |

### [ARG] Page templates and documentation

The Vite and Svelte HTML templates define client entry points. Vocs compiles MDX pages at build time, including the interactive components imported by the landing page. The landing page supplies its title and description as literal frontmatter.

| Source | SHA-256 |
| --- | --- |
| `apps/svelte-ethers/src/app.html` | `cf9def75676380e8251c480f5bf1fd3a2ac91b1ff42b264477881a88943c7200` |
| `apps/vite/index.html` | `e484a6e14402bdfd588c3984d06ce1d2a921812f9db6b8afe14614118edb33ba` |
| `docs/src/pages/ecosystem/repo-map.mdx` | `3eb7ce3ad9ad50287d15d199be78280dcd042ba95d2269812d439a25f26d74fd` |
| `docs/src/pages/getting-started.mdx` | `d99162fe11ee60777690d023b11fb7a8e19c0287f044fc9462617ffd33fcbfad` |
| `docs/src/pages/guides/bun.mdx` | `8021c88708877e76d610bb076bd297d409243ac582e1e80d17f22bdc477ad514` |
| `docs/src/pages/guides/esbuild.mdx` | `e5ea30a42a1db51f2f11e98c21d45ee5956c1c41ab16ef12d203989034b90c88` |
| `docs/src/pages/guides/next.mdx` | `7b417f598fad9850c00594bdd5b5ba7199fed2f080824f975459abad9b374258` |
| `docs/src/pages/guides/solidity-imports.mdx` | `8b2986f599423d9d3ef18be3c54b294c1d3d56b5588fef2361b7fd726cda8a99` |
| `docs/src/pages/guides/svelte-ethers.mdx` | `64ed890d7c87cbf50e132906a7dbd005cc57ef63d1183f78c7d3c125501b88d0` |
| `docs/src/pages/guides/vite.mdx` | `d161c4b29285e7ed7ea471e27443e72d763067e6dc8d460f3d3c33f64d3fdb25` |
| `docs/src/pages/index.mdx` | `190fdf57bd40600d90ee0dc62bee2b0754cc2f879eecb4d6ddd118bb1df0ff5a` |
| `docs/src/pages/reference/bun.mdx` | `e00aec2c01c72dfcb613c906be09d79af2c673969e22c22b341c3db4e9fb5faf` |
| `docs/src/pages/reference/conventions.mdx` | `864cd1d8f2e12e13863b28429a3ed0326d5eeec386c83be02dbeef64c7395fb5` |
| `docs/src/pages/reference/esbuild.mdx` | `4cd842c8d17a8cef5e4131e875deebe6e5f6c494645e4b9d2b009a764ca63830` |
| `docs/src/pages/reference/overview.mdx` | `97d610fa0a05afbf55162543f3305a44765008065617ad1f3f1334c202683c1b` |
| `docs/src/pages/reference/testing.mdx` | `98cf80a8d10e4cbe89cd4b684345a2e67e14e1a556cccf669dc3ca901a55223c` |

### [ARG] Scheduled repository workflows

Smithers schedules fixed install, build, test, README and private app checks as sandbox jobs. These jobs execute repository scripts using the configured sandbox capability.

| Source | SHA-256 |
| --- | --- |
| `.smithers/workflows/deps-rebuild.ts` | `f7680e50cfe9bdb40bb22d2b5a05d4eb270b640f8654c0d2d529bcc47e32f90e` |
| `.smithers/workflows/gardening.ts` | `6d0ade89ba70e0cce6e90b1e9a1604a277b0f49d7da78ca50affc63b860fe30b` |
