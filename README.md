# news-image-20261206

[![make.fun · news-image-20261206](https://make.fun/badge/news-image-20261206.svg)](https://make.fun/bounty/news-image-20261206?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261206)
[![rank](https://make.fun/badge/news-image-20261206/Tuapaaas/news-image-20261206/rank.svg)](https://make.fun/bounty/news-image-20261206/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261206)
[![reward](https://make.fun/badge/news-image-20261206/Tuapaaas/news-image-20261206/reward.svg)](https://make.fun/bounty/news-image-20261206?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261206)

A program that sums up the world news of Sunday 6 December 2026 in one
image. It draws a newspaper front page — masthead, lead story and five
more panels — entirely in code: its own PNG encoder, its own 5x7 bitmap
font and its own vector pictograms. No network, no downloads, no assets.

Stories covered: the Fort Hood shooter executed by firing squad; eight
hostages killed in the Reko Diq mine attack in Pakistan; a tunnel fire
that killed 26 in China; US jobs falling by 6,000 in November; the UK
spy chief's toll of 600,000 Russian troops killed in Ukraine; and Isack
Hadjar's first F1 pole in Abu Dhabi.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This writes `out/entry.png` (1024x1024 PNG). Two runs produce
byte-identical output.

Built for [make.fun](https://make.fun/bounty/news-image-20261206).
