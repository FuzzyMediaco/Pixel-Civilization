import { registerEstateStyles } from "../villaEstate";
import { aegean } from "./aegean";
import { basalt } from "./basalt";
import { cedar } from "./cedar";
import { gamberaia } from "./gamberaia";
import { lotus } from "./lotus";
import { marbella } from "./marbella";
import { orchard } from "./orchard";
import { starwater } from "./starwater";

/** Order matches VILLA_STYLES. */
registerEstateStyles([gamberaia, aegean, starwater, cedar, marbella, orchard, lotus, basalt]);
