import { glassCss } from "../../widgetKit/glass.ts";
import { arriveCss } from "../../widgetKit/arrive.ts";
import { satoshiFaces, satoshiStack } from "../../widgetKit/satoshi.ts";

const dark = [`html[data-kit-theme="dark"] body`];
const subtext = `.logCard :is([class*="_tile_"]:not([class*="_avatar_"] *), [class*="_headSub_"], [class*="_sheetWho_"], [class*="_part_"], .logWords > p, .logFactLabel, .logLineRowWords, [class*="_railName_"], [class*="_headEnd_"], [class*="_emailWords_"], [class*="_eventMeta_"], [class*="_taskMeta_"], .logFactNote, .logCardHeading, .logPeople span, [class*="_noticeWhen_"], [class*="_noticeWords_"], [class*="_pageWords_"], [class*="_label_"], [class*="_appPageDay_"], [class*="_appPageTitle_"], [class*="_appPageWords_"])`;
const leafFill = "linear-gradient(180deg,rgba(255,255,255,.96),rgba(255,255,255,.84))";

export function glassCardsCss(): string {
  return `${satoshiFaces()}${glassCardsRules()}`;
}

export function glassCardsRules(): string {
  return `:root,html,[data-theme-scope],[data-kit-theme]{--font-family-ui:${satoshiStack}!important;--font-family-display:${satoshiStack}!important}html,body{font-family:${satoshiStack}}
${glassCss({
  surface: `:is(.logCard > [class*="_card_"], .logCard [class*="_surface_"]:not(span), .logCard > [class*="_appPage_"], .logCardsView .logCard [data-card-kit][data-tone="face"])`,
  inner: `.logCard :is([class*="_sheet_"], .logQuoteText, .logFact, .logPeople, [class*="_card-secondaryButton_"], [class*="_leaf_"], [class*="_tile_"]:not([class*="_avatar_"] *))`,
  avatar: `.logCard [class*="_avatar_"]`,
  primary: `.logCard [class*="_card-primaryButton_"]`,
  press: `.logCard :is([class*="_card-primaryButton_"], [class*="_card-secondaryButton_"])`,
  text: subtext,
  dark,
  scope: "html body",
})}
html body .logCard [class*="_leaf_"]{background:${leafFill}!important;background-image:${leafFill}!important}
.logCard [class*="_fade_3omyy"]{display:none!important}
${arriveCss(".logCardsView>.logCard", "> :is([data-card-kit], [class*=\"_card_\"], [class*=\"_appPage_\"]) > *")}
.logCard [class*="_scroll_"]{padding-block-end:8px}
.logCard [class*="_page_"] :has(> [class*="_label_"]){opacity:1!important}`;
}
