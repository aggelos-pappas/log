import medium from "../../widgetKit/fonts/satoshiMedium.woff?url";
import bold from "../../widgetKit/fonts/satoshiBold.woff?url";

export const satoshiFaces = ([[medium, "100 550"], [bold, "551 1000"]] as const).map(([url, weight]) => `@font-face{font-family:"Satoshi";src:url(${url}) format("woff");font-weight:${weight};font-display:block}`).join("");
