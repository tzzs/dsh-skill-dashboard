# Changelog

## [2.0.2](https://github.com/tzzs/dsh-skill-dashboard/compare/v2.0.1...v2.0.2) (2026-12-14)


### Bug Fixes

* **client:** remove hover box from discover source tabs ([#41](https://github.com/tzzs/dsh-skill-dashboard/issues/41)) ([3913e8c](https://github.com/tzzs/dsh-skill-dashboard/commit/3913e8cc9a0d9872104314305df2ee06352a2c2d))
* **host:** drop the removed connection.requestRejection fence ([#45](https://github.com/tzzs/dsh-skill-dashboard/issues/45)) ([5c8c418](https://github.com/tzzs/dsh-skill-dashboard/commit/5c8c4181258f5955e4d253bc96aa9220855423e7))

## [2.0.1](https://github.com/tzzs/dsh-skill-dashboard/compare/v2.0.0...v2.0.1) (2026-12-03)


### Bug Fixes

* **host:** flush installed.json before answering, and poll it in tests ([#36](https://github.com/tzzs/dsh-skill-dashboard/issues/36)) ([1c4caad](https://github.com/tzzs/dsh-skill-dashboard/commit/1c4caadd7ef23f5f4bac9d1051d069edbe71663d))

## [2.0.0](https://github.com/tzzs/dsh-skill-dashboard/compare/v1.8.0...v2.0.0) (2026-12-03)


### ⚠ BREAKING CHANGES

* the Host row id changed from @local/dsh-skill-dashboard to @tanzz/dsh-skill-dashboard, so an existing profile must remove the old directory after upgrading.

### Features

* publish the plugin to npm under [@tanzz](https://github.com/tanzz) ([#34](https://github.com/tzzs/dsh-skill-dashboard/issues/34)) ([ad7a195](https://github.com/tzzs/dsh-skill-dashboard/commit/ad7a1956e1c8c45771e3c59b32567d3f247bce33))

## [1.8.0](https://github.com/tzzs/dsh-skill-dashboard/compare/v1.7.2...v1.8.0) (2026-11-29)


### Features

* **skill-dashboard:** make updates manual and restyle Discover ([#32](https://github.com/tzzs/dsh-skill-dashboard/issues/32)) ([c6dd0f2](https://github.com/tzzs/dsh-skill-dashboard/commit/c6dd0f25382a083db9811664fbbaf091757469d7))
* **skill-dashboard:** one invocation switch and a recoverable delete ([#31](https://github.com/tzzs/dsh-skill-dashboard/issues/31)) ([b52bee2](https://github.com/tzzs/dsh-skill-dashboard/commit/b52bee2d779b3769328a002c3e49b9f67495b191))
* **skill-dashboard:** render Discover results as a ranked list ([#29](https://github.com/tzzs/dsh-skill-dashboard/issues/29)) ([2ddfb8a](https://github.com/tzzs/dsh-skill-dashboard/commit/2ddfb8a563bf5d4367f3cafa37f5692204410586))

## [1.7.2](https://github.com/tzzs/dsh-skill-dashboard/compare/v1.7.1...v1.7.2) (2026-11-25)


### Performance Improvements

* **skill-dashboard:** stop Discover cards re-rendering on every keystroke ([#27](https://github.com/tzzs/dsh-skill-dashboard/issues/27)) ([7527dc2](https://github.com/tzzs/dsh-skill-dashboard/commit/7527dc21573eaef9fdfb686a6de64ca21a685174))

## [1.7.1](https://github.com/tzzs/dsh-skill-dashboard/compare/v1.7.0...v1.7.1) (2026-11-25)


### Bug Fixes

* **skill-dashboard:** keep the diagnosis queue responsive while scrolling ([#25](https://github.com/tzzs/dsh-skill-dashboard/issues/25)) ([14d4c4c](https://github.com/tzzs/dsh-skill-dashboard/commit/14d4c4c1c88bbb5c4c26501ffa6979a2fa467d6b))

## [1.7.0](https://github.com/tzzs/dsh-skill-dashboard/compare/v1.6.1...v1.7.0) (2026-11-25)


### Features

* **skill-dashboard:** move update state into the header and filter ([#23](https://github.com/tzzs/dsh-skill-dashboard/issues/23)) ([5950ad4](https://github.com/tzzs/dsh-skill-dashboard/commit/5950ad407eb6fbb39db677aae13c9c49882a7e0d))

## [1.6.1](https://github.com/tzzs/dsh-skill-dashboard/compare/v1.6.0...v1.6.1) (2026-11-25)


### Bug Fixes

* **skill-dashboard:** paint the skill preview as an in-page overlay ([#21](https://github.com/tzzs/dsh-skill-dashboard/issues/21)) ([5b9bf52](https://github.com/tzzs/dsh-skill-dashboard/commit/5b9bf52ae3eb1822eda126bbe4f91639e08a5140))

## [1.6.0](https://github.com/tzzs/dsh-skill-dashboard/compare/v1.5.0...v1.6.0) (2026-11-25)


### Features

* **skill-dashboard:** follow renamed and well-known lock entries ([#18](https://github.com/tzzs/dsh-skill-dashboard/issues/18)) ([34d2eaa](https://github.com/tzzs/dsh-skill-dashboard/commit/34d2eaacfca603691103698f302a31dc65eb1e7e))
* **skill-dashboard:** follow renamed and well-known lock entries ([#18](https://github.com/tzzs/dsh-skill-dashboard/issues/18)) ([8cd9978](https://github.com/tzzs/dsh-skill-dashboard/commit/8cd9978e76a1b98800df0513509b4388d681e1a4))
* **skill-dashboard:** update the whole library and auto-update checked skills ([#19](https://github.com/tzzs/dsh-skill-dashboard/issues/19)) ([2f91c3d](https://github.com/tzzs/dsh-skill-dashboard/commit/2f91c3da2dd2efe0cd31f0e329c3e9f5e524dbfe))

## [1.5.0](https://github.com/tzzs/dsh-skill-dashboard/compare/v1.4.0...v1.5.0) (2026-11-24)


### Features

* **skill-dashboard:** check skills.sh installs for updates and surface them ([#17](https://github.com/tzzs/dsh-skill-dashboard/issues/17)) ([2ab47c1](https://github.com/tzzs/dsh-skill-dashboard/commit/2ab47c1d672db6544243cf2d2cca2b37b5beab69))
* **skill-dashboard:** make segmented switches show their selection clearly ([#15](https://github.com/tzzs/dsh-skill-dashboard/issues/15)) ([8d40a8c](https://github.com/tzzs/dsh-skill-dashboard/commit/8d40a8c16ecfcdd0d8d5f25c1f9c4cf16775ca92))

## [1.4.0](https://github.com/tzzs/dsh-skill-dashboard/compare/v1.3.0...v1.4.0) (2026-11-24)


### Features

* **skill-dashboard:** redesign loading & DSH-native UI, refine i18n, and optimize runtime ([#10](https://github.com/tzzs/dsh-skill-dashboard/issues/10)) ([4ae341c](https://github.com/tzzs/dsh-skill-dashboard/commit/4ae341c3618b3d20c7806b51e075d9da72751aa6))
* **skill-dashboard:** update skills from GitHub and both registries ([#13](https://github.com/tzzs/dsh-skill-dashboard/issues/13)) ([f418f62](https://github.com/tzzs/dsh-skill-dashboard/commit/f418f625f0fc0d79aeadea00f0f5ec1c36b15b41))


### Performance Improvements

* **skill-dashboard:** paint the installed list in batches and memoize rows ([#14](https://github.com/tzzs/dsh-skill-dashboard/issues/14)) ([4828f02](https://github.com/tzzs/dsh-skill-dashboard/commit/4828f022953ddec6213e234b5b5006f3c59eee87))

## [1.3.0](https://github.com/tzzs/dsh-skill-dashboard/compare/v1.2.0...v1.3.0) (2026-11-23)


### Features

* **skill-dashboard:** diagnose skill usage and clean up idle skills ([#7](https://github.com/tzzs/dsh-skill-dashboard/issues/7)) ([d401d18](https://github.com/tzzs/dsh-skill-dashboard/commit/d401d18efa26dd9ebc4b2fd63e6891bbfea65090))
* **skill-dashboard:** refine navigation and preview reading ([#9](https://github.com/tzzs/dsh-skill-dashboard/issues/9)) ([69afa6a](https://github.com/tzzs/dsh-skill-dashboard/commit/69afa6aad8fcf8791f3b1214b786f2353a110892))

## [1.2.0](https://github.com/tzzs/dsh-skill-dashboard/compare/v1.1.0...v1.2.0) (2026-11-22)


### Features

* **skill-dashboard:** detect coding agents from their skill roots ([#6](https://github.com/tzzs/dsh-skill-dashboard/issues/6)) ([6b83548](https://github.com/tzzs/dsh-skill-dashboard/commit/6b83548ef21426261c9f82d798ceb8f7d0076513))
* **skill-dashboard:** improve dashboard navigation and layout ([61ca198](https://github.com/tzzs/dsh-skill-dashboard/commit/61ca1989b5a2468246760df093160ceb3d17b014))

## [1.1.0](https://github.com/tzzs/dsh-skill-dashboard/compare/v1.0.1...v1.1.0) (2026-11-20)


### Features

* **skill-dashboard:** modernise the panel controls and page proportions ([c03c44a](https://github.com/tzzs/dsh-skill-dashboard/commit/c03c44a77e053adb8bee8d13e7cffb34d967c385))

## [1.0.1](https://github.com/tzzs/dsh-skill-dashboard/compare/v1.0.0...v1.0.1) (2026-11-18)


### Bug Fixes

* **skill-dashboard:** add file-tree preview and period usage statistics ([c422302](https://github.com/tzzs/dsh-skill-dashboard/commit/c422302449ea3625d009983a345629b2361dfda7))
* **skill-dashboard:** compare resolved paths before managing a skill ([9517342](https://github.com/tzzs/dsh-skill-dashboard/commit/951734258e8e416f23c5f13fe2b18d8b9aaef582))
* **skill-dashboard:** compare resolved roots before filtering candidates ([e6cc9a2](https://github.com/tzzs/dsh-skill-dashboard/commit/e6cc9a27701f61f0ec49007ede122b49676e0899))
