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

Zustand stores persist chain selection, transaction history, styles and config in browser storage through a browser-only storage accessor. The provider store also creates forked clients. Stored transaction results can contain addresses, calldata and logs. Origin-local storage is readable by scripts served from that origin.

| Source | SHA-256 |
| --- | --- |
| `apps/next/src/lib/constants/providers.ts` | `5864806908852c6c5dd73e690bbb780cdfcb11a9f4be25e2962cb5c2d6eca2f5` |
| `apps/next/src/lib/local-storage.ts` | `531f00d95aa2f59fa69b9246b03d05140afdae538071df1c96591d5dcc29b3ab` |
| `apps/next/src/lib/store/use-config.ts` | `da075b786d5c1b84981cf05883480437672dc5279618f17454306cab7fb09ff4` |
| `apps/next/src/lib/store/use-provider.ts` | `3e794cf0be501de86e46bdfbd4509b3d11cc35d11289e28571caa26e2e047474` |
| `apps/next/src/lib/store/use-styles.ts` | `47463efbd66e015c5ce8659ef9e4bbced0094a6b48b272d1b07d0e5559fc40c0` |
| `apps/next/src/lib/store/use-tx.ts` | `bde4c014f7c793b9fc7f6a7ddcdaf6f46c9ad36418c36b8a2f5d5acdebfc0e92` |

### [ARG] Simulated calls and chain selection

The account, caller, arbitrary-call and ABI table views pass form values to the selected memory client and update transaction history. Selection controls can skip balance checks for simulations. Results and reverts are presented to the user.

| Source | SHA-256 |
| --- | --- |
| `apps/next/src/components/core/about.tsx` | `d0318eed6aaa1b985e4e58e7f740b624a3833729c8ea2747e7155d19e64644fd` |
| `apps/next/src/components/core/account-state.tsx` | `2655f5414fdb30b772cd1d4f03069780f89b5e8af50a108a00ef02200b3741be` |
| `apps/next/src/components/core/arbitrary-call.tsx` | `bd340ec51d8e5881cf806393b563476ac772de2b606ca0ddcc41b667c4f4eced` |
| `apps/next/src/components/core/example.tsx` | `eb4dbde65389ae23c9c86197ad6fc8e9a71af5fbd12bfc5d8e480474739ba5b4` |
| `apps/next/src/components/core/header.tsx` | `25af6c5e0fbfc51bd3f0dcf86c3e3cb0fa2bd7303377cfa269c99c87e3636722` |
| `apps/next/src/components/core/interact.tsx` | `691ebe910bdd0b8ee74f1231cdce1203a1fab500bf6acfcaec6ab54cb4197a5a` |
| `apps/next/src/components/core/interface/index.tsx` | `6a3a57edecf879749447f2074a6324ce6037f00d87fc7638cacf61b811ba2ad1` |
| `apps/next/src/components/core/interface/table.tsx` | `5c8c02fde0681414e80a209b0310cf7e067294baa95c6aeb7afc9bd3e2a57bcd` |
| `apps/next/src/components/core/search-bar.tsx` | `43395f55f971ca20f5121d370de3bd8bf3f4e1b0cd24b5605f85ac6ba9b084e9` |
| `apps/next/src/components/core/selection/caller.tsx` | `8e2fa74c22bd54b1e02e4d36f348b08e4bc639e5d5ba6dd310585a57fa4fb862` |
| `apps/next/src/components/core/selection/chain.tsx` | `c04ad218a62c5c9b35aba47f1252199b1eb9ba81e6a85f32bc08fbb17143db43` |
| `apps/next/src/components/core/selection/skip-balance.tsx` | `863bb64c02010c3c335d4dbe279a15e7b05ba6958f47276d510fef51c4bf210d` |
| `apps/next/src/components/core/tx-history/collapsible-mobile.tsx` | `a90accc354bedc8bc3fd463e9acb3c16b49ce7df279ca7d0b0f5c4ca76c65ecd` |
| `apps/next/src/components/core/tx-history/index.tsx` | `52ceafeaea1c02f6fa427ad5beb8eef33f23491fa3fd8cefa6fd8efe17d3b3a5` |
| `apps/next/src/components/core/tx-history/table.tsx` | `6f3864785ae3ee54f4e39224061068e4deb8c246e32c07bdb4046a7fb42b39b8` |

### [ARG] Browser worker and compiler

SolEditor exchanges source and request IDs with a module worker. SolcWorker parses the message with Zod and compiles Solidity with version 0.8.23. Source size and compilation time are caller-controlled.

| Source | SHA-256 |
| --- | --- |
| `apps/vite/src/SolEditor.tsx` | `4491ebc294c689911c610642a2a4d2788299ffc6e02b0b1858007a5829831f4e` |
| `apps/vite/src/SolcWorker.ts` | `eaca904f404ef1961c8f5594cbc1c2a1aae0f8fe7561fbe2aef12757e873e50a` |
| `apps/vite/src/hooks/useDebounce.ts` | `1b809c082a0a5c37a25e32bfc72d78a800e70bdcc8b5e327fbbd2b2beeb2cdc1` |

### [ARG] User-authorized deployment and wallet writes

The Foundry script reads the deployer key from its process environment and broadcasts a deployment. The Wagmi write component calls the connected wallet on a click and refreshes balance after confirmation.

| Source | SHA-256 |
| --- | --- |
| `apps/vite/script/Deploy.s.sol` | `135a71f861c3c11bf3f356852811ee6f42397969b08182fa26febcd5c12d75f0` |
| `apps/vite/src/wagmi/WagmiWrites.tsx` | `9633f9310b4c1cc9e410374a951a3ef018185ae72daf29772e5793aaa32d2d78` |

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

### [ARG] Public RPC and wallet integrations

The Bun, esbuild, Svelte and Vite examples use published TEVM, viem, ethers or Wagmi APIs to read chain state, subscribe to events or build forked clients. The interactive examples can contact configured remote RPC endpoints.

| Source | SHA-256 |
| --- | --- |
| `apps/bun/readContract.ts` | `2108bd6d0cb6e11693da1e97f71a37c3685615394b271d9a4c7a746d35e3a159` |
| `apps/esbuild/src/addresses.js` | `ffe86c7c93435be100350a6747eac328c7555cd38c98d3c9d3583c811fb919d3` |
| `apps/esbuild/src/constants.js` | `d36c29085749dd90145469025bf647024e9856911cded545a4ef2c9704f0f0a9` |
| `apps/esbuild/src/index.js` | `f00d944ed6bad822e1fc76f5a9e037197234d58542f9b5ec7de895a75c0fc4d6` |
| `apps/esbuild/src/ownerOf.js` | `4199b3adabf3cb018343b1496dfdb03e5e6233bdd8392f9e2e0e47fc6a13ba99` |
| `apps/svelte-ethers/src/addresses.ts` | `918d63df73a86cfe305982074b765270de0d19586e77946f8500096494439ec4` |
| `apps/svelte-ethers/src/lib/index.js` | `4beec0ade3bea5be651939b305bccf69d48506c74eda0a1a50a0dd6c79c4e91a` |
| `apps/svelte-ethers/src/routes/+page.svelte` | `f85c1b13ad467174ec5291338f01972caba94d2e27d34d2c8d668509870a15a4` |
| `apps/vite/src/EthersExample.tsx` | `b39faf414e2de58ba3894f4c4a99b5fa136bbb1e5d7f79cc4ab42994439fc5bd` |
| `apps/vite/src/vm/Pure.tsx` | `2356bdb53df783b26d3265f1f61b6cafab103555bc137d83f3c8767ca3f78c1a` |
| `apps/vite/src/vm/run.ts` | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |
| `apps/vite/src/wagmi.ts` | `0c7b09016162255518fa0ca3d0e89e1b200660b060ff28e32d3640b20b6a87a2` |
| `apps/vite/src/wagmi/WagmiEvents.tsx` | `58f23c1eb103cb8679a20738f7509528e4f92c0e04befbc63d375750fa0c2864` |
| `apps/vite/src/wagmi/WagmiReads.tsx` | `94a0a72eb2d14cb8616feb14e79227dbc0eb40638f83a9e7133074568030751a` |

### [FUZZ] Input formatting and serialization

The adjacent fast-check suites exercise Solidity input conversion and BigInt serialization used in transaction forms and browser output. These tests cover their declared generators.

| Source | SHA-256 |
| --- | --- |
| `apps/next/src/lib/utils.ts` | `6ace591f1e67d30717f33873e006b17a88aff1aa1f19644cc8981376515a5faa` |
| `apps/vite/src/utils/stringify.ts` | `b8041af50c3e639dcf9dbb826eaebaac7243f86d5b9064634d811f65b0ceb491` |

### [TEST] HTTP smoke harness

The web app E2Es spawn production servers on loopback, require HTML markers, and fetch same-origin page assets. The command and environment come from the invoking test runner.

| Source | SHA-256 |
| --- | --- |
| `scripts/smoke-http.mjs` | `3a2c7b5cef2aef134ab68e6d1641ddc727a4965959c122acd91d2c7625f8edb4` |

### [FUZZ] Repository validation

The manifest fuzzer feeds synthetic package, config and README data to the validators and requires valid repository inputs and rejected policy mutations. File-system checks read the checkout.

| Source | SHA-256 |
| --- | --- |
| `scripts/fuzz.mjs` | `59c011cd100f6d86e0b09ea69881b4e4da296c1531e2550dfa9f705849f472bd` |
| `scripts/verify-examples.mjs` | `f9b230e191c863412ae5fad9cc6e4f1fa291f180e15509ff5a568411add06ba6` |

### [ARG] Build and plugin configuration

Build files import published compilers, load Solidity plugins or define framework transforms. They execute with the build environment’s filesystem permissions. Next exposes the configured Alchemy application key to the browser to support browser RPC. Explorer API keys are read by the server route.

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
| `apps/vite/vite.config.ts` | `b46833d0eddbbef6b44af4a946b237dfa8e2c2b4e2df1e13a35fd52d773926d4` |
| `docs/vocs.config.ts` | `8171c174f5a93fff84b5b11eaa386d332b425f7121e39904b96179530446b185` |

### [ARG] Browser presentation and component state

Next.js routes and components render React values, update form/table state, and in interactive controls schedule timers or write an address to the clipboard. Framework bindings handle DOM rendering. The Vite entry renders the example UI and composes its providers.

| Source | SHA-256 |
| --- | --- |
| `apps/next/src/app/address/[account]/page.tsx` | `73f1bc7f89c793f2e8adf111080792b341c904fa08d59af8f251d3aa50325ff9` |
| `apps/next/src/app/global-error.tsx` | `77ac51ea0a6fecccd547de057c2997a6d9bad18801fcd245797aa86711809fea` |
| `apps/next/src/app/layout.tsx` | `b964928aa3c159fcc8423b5ca13d45bef749dec15bdaaa2dc7eeb8f743422e48` |
| `apps/next/src/app/loading.tsx` | `d8dede9da3c74de9b5d9b7a2d0e63b3e9f5710ee3c3bbe679266697d9a5f0125` |
| `apps/next/src/app/not-found.tsx` | `63b8dc750da40e76d904a7b416ddb87e9dbeedccf6400d53f8bdaae6056424e0` |
| `apps/next/src/app/page.tsx` | `dd93f1391be97ce1cc047b75caf25fcc1f597c3a77f85a887c9be3a630f4d5ec` |
| `apps/next/src/components/common/currency-amount.tsx` | `0c8d5894c851faf6bf5881ba564af39bc65c10ecdf1e7a292cb6a3af26663a89` |
| `apps/next/src/components/common/elapsed-time.tsx` | `12f0da4e54629e0821b96605840418a24e28dd8e704dc71dbd9c4bc529f8284b` |
| `apps/next/src/components/common/icons.tsx` | `a7d5110b28ac9729dcebae8303a68a81453582e8628bb1e348618b61d94449f6` |
| `apps/next/src/components/common/nav-bar.tsx` | `7cd1e98b4a185e7eef3f7df95b0777bdeb8a216dd071e44d36fb68943e5bf3ab` |
| `apps/next/src/components/common/shrinked-address.tsx` | `e3cc6f052db4c5bcde4609a969e99e270335bc672d7f643e923b939b2ff4d53e` |
| `apps/next/src/components/common/site-header.tsx` | `409b5e540a54f3362989b9735e3e3e2b812b5f5ba47aeb1a345369f0d47b9b05` |
| `apps/next/src/components/common/theme-toggle.tsx` | `1814c851b8d2f636fd2f341da0f45f3e7bebda9273b2c5e045ffad232bbcd00f` |
| `apps/next/src/components/common/tooltip-responsive.tsx` | `aea44463b0acc52076fead5dd5dc3f87253e7a6c5454f0af34015ba86c337046` |
| `apps/next/src/components/common/typography.tsx` | `1e45e144c011856647abc83fe1e83d6e112b77886514ad37547a869bd4aeb963` |
| `apps/next/src/components/config/theme-provider.tsx` | `a13139cf8435eca17140ce1b40a70e12b213cfa6fad02ccc8af39acc7859908f` |
| `apps/next/src/components/config/theme-switcher.tsx` | `c0a6bcfeb45282d29d0c9cbb1f2e53ffef81e67e7c1012a798a786557cb218a0` |
| `apps/next/src/components/layouts/base.tsx` | `4607b88cac6bde7e17526d6ad1ed3a4c31111c006a16208e7922be060869b4b5` |
| `apps/next/src/components/layouts/container.tsx` | `22388e6734dbc66ed287dc609ec7562e11bacffe9d21fc3a34a2d3278e24aa70` |
| `apps/next/src/components/templates/combobox-responsive.tsx` | `94da5b00b69afd6f6a838129a3f7b8dcd2d5ffead3e210bb640b1e094d99b869` |
| `apps/next/src/components/templates/table/column-header.tsx` | `11b610d32c718314e080383ff6a4eb3c4d1b2eecbafeac9ee03a024f68ec21f4` |
| `apps/next/src/components/templates/table/data-table-expandable.tsx` | `fdd7c9153005756aeca9384e7373cf607c615db07fc6327f471d3994f00542d9` |
| `apps/next/src/components/templates/table/data-table.tsx` | `0877cab62c57087f8511ad5962d651e570bbc8b25109fa60c7beab50f7c943f8` |
| `apps/next/src/components/templates/table/faceted-filter.tsx` | `2615e064ad762939f36508bd5432dba086a4c75b859fbdf53e5020be186f11eb` |
| `apps/next/src/components/templates/table/pagination.tsx` | `5863f0ccb856959d6ee8151f60288a3edd1fc8fe93d21fbfcbce2036a0bf4f1b` |
| `apps/next/src/components/templates/table/view.tsx` | `6f3f090b980df59efee9a94e695a7587de93103e9dfe82c47071a172b42ab04e` |
| `apps/next/src/components/ui/accordion.tsx` | `6802363f2a6de3cef33e9bbaf1d10b0567d03eae0dc0b5af67bd6a4d688736de` |
| `apps/next/src/components/ui/badge.tsx` | `8eac2f3d2564ba2739256c9c55c594082b3816f10aac533bf228358f0d240cf5` |
| `apps/next/src/components/ui/button.tsx` | `e889d367c6b3002186c74c8621b984b624f06041245dcfb4240487da99cd4576` |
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
| `apps/vite/src/App.tsx` | `81ec39827086c5a957ca37fafaa821d88facade82e4cede1a1fa32230b9e3624` |
| `apps/vite/src/addresses.ts` | `1de19fa18753126774902766e23012c4fc85562b3bcdacbb6e30b8f63f98aa76` |
| `apps/vite/src/main.tsx` | `58a4682d6ebd68c940dac7876931f4d307a55b1251b09ebe7b786bb6533477fd` |
| `apps/vite/src/utils/getRandomInt.ts` | `81387b28ca0d39977384e795b0fe9273623fd56c1274b602ad4608797cdf3165` |

### [ARG] Documentation interface

The docs render examples, links and snippets. Copy controls write the selected command to the browser clipboard after user interaction and reset local state on a timer.

| Source | SHA-256 |
| --- | --- |
| `docs/src/components/CodeWindow.tsx` | `3f718ccd8c45e3cb6c41e13d7c73510b2addb5f8cdde1b90e198fa7be5a0eba1` |
| `docs/src/components/CopyCommand.tsx` | `2fc4b69ec709570bd810f0171a57a5bc6ec18c6fd81703a7ad7d6f4ee95926b6` |
| `docs/src/components/ExampleExplorer.tsx` | `f9b463326a50bef8e49a8bd447f25c1c70034697c8166e2428957a3098811ca0` |
| `docs/src/components/FeatureGrid.tsx` | `95ea5b99630db6dfe5cfb58de10db6ec0bb029ef21e4694c5df96183cd3aa87a` |
| `docs/src/components/LandingHero.tsx` | `424b9b3215c865cf3f6d371469d5053739cb96dcd828593d4e617d066265bb67` |
| `docs/src/components/SiteSwitcher.tsx` | `a3e07999acf3f24f4fec59e5cc5b13ddcaae201322aa50d6e02d7f679f33377a` |

### [ARG] Quality measurement

Repository instrumentation runs on local example inputs in the test runner. Benchmark timings depend on the runtime and machine.

| Source | SHA-256 |
| --- | --- |
| `scripts/bench-validation.mjs` | `53af89d350ebca804e518a9cac10324936b4c7c7409eb8fbd69bfb344cb2e79b` |

### [ARG] Page templates and documentation

The Vite and Svelte HTML templates define client entry points. Vocs compiles MDX pages at build time, including the interactive components imported by the landing page.

| Source | SHA-256 |
| --- | --- |
| `apps/svelte-ethers/src/app.html` | `cf9def75676380e8251c480f5bf1fd3a2ac91b1ff42b264477881a88943c7200` |
| `apps/vite/index.html` | `e484a6e14402bdfd588c3984d06ce1d2a921812f9db6b8afe14614118edb33ba` |
| `docs/src/pages/ecosystem/repo-map.mdx` | `3eb7ce3ad9ad50287d15d199be78280dcd042ba95d2269812d439a25f26d74fd` |
| `docs/src/pages/getting-started.mdx` | `60a7cfbc46bdf4c4fb39bdccd62bbdc0c8c7bb50bb56667cadd3e8ab0b5c8970` |
| `docs/src/pages/guides/bun.mdx` | `8021c88708877e76d610bb076bd297d409243ac582e1e80d17f22bdc477ad514` |
| `docs/src/pages/guides/esbuild.mdx` | `e5ea30a42a1db51f2f11e98c21d45ee5956c1c41ab16ef12d203989034b90c88` |
| `docs/src/pages/guides/next.mdx` | `7b417f598fad9850c00594bdd5b5ba7199fed2f080824f975459abad9b374258` |
| `docs/src/pages/guides/solidity-imports.mdx` | `8b2986f599423d9d3ef18be3c54b294c1d3d56b5588fef2361b7fd726cda8a99` |
| `docs/src/pages/guides/svelte-ethers.mdx` | `d390837aa5230b3803ac5b403562d3d23b388293eb23a34036b139a404cfd608` |
| `docs/src/pages/guides/vite.mdx` | `588c4499aaca823de1b7d4d420a470fea6e27466e4d1e5f0d961b3ca326b1037` |
| `docs/src/pages/index.mdx` | `fd02172cbf48c047dd06595a0a4a026906887ec38ace2f85fba4968f72a89996` |
| `docs/src/pages/reference/bun.mdx` | `e00aec2c01c72dfcb613c906be09d79af2c673969e22c22b341c3db4e9fb5faf` |
| `docs/src/pages/reference/conventions.mdx` | `5504d914976bac6b4ef6fa2bcc30f38eeba3adb57249819a425d606dcca28ce5` |
| `docs/src/pages/reference/esbuild.mdx` | `4cd842c8d17a8cef5e4131e875deebe6e5f6c494645e4b9d2b009a764ca63830` |
| `docs/src/pages/reference/overview.mdx` | `97d610fa0a05afbf55162543f3305a44765008065617ad1f3f1334c202683c1b` |
| `docs/src/pages/reference/testing.mdx` | `98cf80a8d10e4cbe89cd4b684345a2e67e14e1a556cccf669dc3ca901a55223c` |

### [ARG] Scheduled repository workflows

Smithers schedules fixed install, build, test, README and release checks as sandbox jobs. These jobs execute repository scripts using the configured sandbox capability.

| Source | SHA-256 |
| --- | --- |
| `.smithers/workflows/deps-rebuild.ts` | `1376d4d5764f2693b60a01192a94c5328b27306ae88f0f12f6923cabc0736cee` |
| `.smithers/workflows/gardening.ts` | `6d0ade89ba70e0cce6e90b1e9a1604a277b0f49d7da78ca50affc63b860fe30b` |
