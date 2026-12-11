// Every other country of the world. Row: CODE iso2 Name|alias|alias shirt shorts socks (colour letters below).
// The first 40 nations (sim/match.js) are hand-tuned; these are added to NATIONS and to the comment matcher.
const C = { R: '#d63a3a', W: '#f2f2f2', B: '#2a55c9', N: '#23306b', L: '#8fc8f0', G: '#357f33', Y: '#f2d22e', O: '#f08a24', K: '#222a30', M: '#8a2a3a' };
const ROWS = `AFG af Afghanistan|afghan R K G
ALB al Albania|albanian R K R
DZA dz Algeria|algerian|algerie W G W
AND ad Andorra|andorran B Y R
AGO ao Angola|angolan R K R
ATG ag Antigua and Barbuda|antigua|antiguan R K Y
ARM am Armenia|armenian R B O
AZE az Azerbaijan|azerbaijani|azeri B R G
BHS bs Bahamas|the bahamas|bahamian Y K Y
BHR bh Bahrain|bahraini R W R
BGD bd Bangladesh|bangladeshi G R G
BRB bb Barbados|barbadian N Y N
BLR by Belarus|belarusian|belorussia R G R
BLZ bz Belize|belizean B R B
BEN bj Benin|beninese G Y R
BTN bt Bhutan|bhutanese Y O Y
BOL bo Bolivia|bolivian G W G
BIH ba Bosnia and Herzegovina|bosnia|bosnian B W B
BWA bw Botswana|botswanan L K L
BRN bn Brunei|bruneian Y K Y
BGR bg Bulgaria|bulgarian W G R
BFA bf Burkina Faso|burkinabe R G R
BDI bi Burundi|burundian R W R
KHM kh Cambodia|cambodian B R B
CMR cm Cameroon|cameroonian G R Y
CPV cv Cape Verde|cabo verde|cape verdean B W B
CAF cf Central African Republic|central african B W Y
TCD td Chad|chadian B Y R
CHL cl Chile|chilean R B W
CHN cn China|chinese R R Y
COM km Comoros|comorian G W G
COG cg Congo|republic of the congo|congo brazzaville R G Y
COD cd DR Congo|drc|democratic republic of the congo|congo kinshasa B R Y
CRI cr Costa Rica|costa rican R B R
CIV ci Ivory Coast|cote d ivoire|ivorian O W G
CUB cu Cuba|cuban R B R
CYP cy Cyprus|cypriot W W W
DJI dj Djibouti|djiboutian L W L
DOM do Dominican Republic|dominican B R B
ECU ec Ecuador|ecuadorian|ecuadorean Y B R
SLV sv El Salvador|salvadoran B W B
GNQ gq Equatorial Guinea|equatorial guinean R G R
ERI er Eritrea|eritrean R B R
EST ee Estonia|estonian B K W
SWZ sz Eswatini|swaziland|swazi B Y B
ETH et Ethiopia|ethiopian G Y R
FJI fj Fiji|fijian L W L
FIN fi Finland|finnish|suomi W B W
GAB ga Gabon|gabonese G Y B
GMB gm Gambia|the gambia|gambian R B G
GEO ge Georgia|georgian W W R
GRC gr Greece|greek|hellas W B W
GRD gd Grenada|grenadian Y G R
GTM gt Guatemala|guatemalan L W L
GIN gn Guinea|guinean R Y G
GNB gw Guinea-Bissau|guinea bissau R G Y
GUY gy Guyana|guyanese G Y R
HTI ht Haiti|haitian B R B
HND hn Honduras|honduran W B W
HKG hk Hong Kong|hongkong R W R
ISL is Iceland|icelandic|icelander B W R
IRN ir Iran|iranian W G R
IRQ iq Iraq|iraqi W G W
ISR il Israel|israeli W B W
JAM jm Jamaica|jamaican Y K G
JOR jo Jordan|jordanian W G R
KAZ kz Kazakhstan|kazakh L Y L
KEN ke Kenya|kenyan R K G
KIR ki Kiribati|kiribati R B R
PRK kp North Korea|dprk R B R
KOS xk Kosovo|kosovar B W B
KWT kw Kuwait|kuwaiti W G R
KGZ kg Kyrgyzstan|kyrgyz R R Y
LAO la Laos|laotian R B R
LVA lv Latvia|latvian M W M
LBN lb Lebanon|lebanese R W R
LSO ls Lesotho|basotho B W G
LBR lr Liberia|liberian R N W
LBY ly Libya|libyan R K G
LIE li Liechtenstein|liechtensteiner B R B
LTU lt Lithuania|lithuanian Y G R
LUX lu Luxembourg|luxembourgish|luxembourger R W L
MDG mg Madagascar|malagasy R W G
MWI mw Malawi|malawian R K G
MYS my Malaysia|malaysian Y B R
MDV mv Maldives|maldivian R G R
MLI ml Mali|malian G Y R
MLT mt Malta|maltese W R W
MHL mh Marshall Islands|marshallese B W B
MRT mr Mauritania|mauritanian G Y G
MUS mu Mauritius|mauritian R B Y
FSM fm Micronesia|micronesian L W L
MDA md Moldova|moldovan B Y R
MCO mc Monaco|monegasque R W R
MNG mn Mongolia|mongolian R B R
MNE me Montenegro|montenegrin R Y R
MOZ mz Mozambique|mozambican G Y R
MMR mm Myanmar|burma|burmese Y G R
NAM na Namibia|namibian B R W
NRU nr Nauru|nauruan B Y B
NZL nz New Zealand|kiwi|new zealander W K W
NIC ni Nicaragua|nicaraguan B W B
NER ne Niger|nigerien O W G
MKD mk North Macedonia|macedonia|macedonian R Y R
NIR gb Northern Ireland|n ireland|northern irish G W G
OMN om Oman|omani R W G
PAK pk Pakistan|pakistani G W G
PLW pw Palau|palauan L Y L
PSE ps Palestine|palestinian R W G
PAN pa Panama|panamanian R B W
PNG pg Papua New Guinea|png|papuan R K Y
PRY py Paraguay|paraguayan R B W
PER pe Peru|peruvian W R W
PHL ph Philippines|filipino|philippine B R B
QAT qa Qatar|qatari M W M
ROU ro Romania|romanian Y B R
RUS ru Russia|russian R W B
RWA rw Rwanda|rwandan L Y G
KNA kn Saint Kitts and Nevis|st kitts G R Y
LCA lc Saint Lucia|st lucia L W L
VCT vc Saint Vincent and the Grenadines|st vincent G Y B
WSM ws Samoa|samoan R B R
SMR sm San Marino|sammarinese L W L
STP st Sao Tome and Principe|sao tome G Y R
SAU sa Saudi Arabia|saudi|saudi arabian W G W
SRB rs Serbia|serbian R B W
SYC sc Seychelles|seychellois B Y R
SLE sl Sierra Leone|sierra leonean G W B
SGP sg Singapore|singaporean R W R
SVN si Slovenia|slovenian W B W
SLB sb Solomon Islands|solomon B Y G
SOM so Somalia|somali L W L
ZAF za South Africa|south african|bafana Y G Y
SSD ss South Sudan|south sudanese W R G
LKA lk Sri Lanka|sri lankan Y M Y
SDN sd Sudan|sudanese R W K
SUR sr Suriname|surinamese G R G
SYR sy Syria|syrian R W K
TWN tw Taiwan|taiwanese|chinese taipei B W R
TJK tj Tajikistan|tajik R W G
TZA tz Tanzania|tanzanian G K Y
THA th Thailand|thai B R W
TLS tl Timor-Leste|east timor|timor leste R K Y
TGO tg Togo|togolese G Y R
TON to Tonga|tongan R W R
TTO tt Trinidad and Tobago|trinidad|trinbagonian R K R
TUN tn Tunisia|tunisian R W R
TKM tm Turkmenistan|turkmen G R G
TUV tv Tuvalu|tuvaluan L Y L
UGA ug Uganda|ugandan Y K R
ARE ae United Arab Emirates|uae|emirati W K R
UZB uz Uzbekistan|uzbek W B G
VUT vu Vanuatu|ni vanuatu R G Y
VAT va Vatican City|vatican|holy see Y W Y
VEN ve Venezuela|venezuelan M M M
VNM vn Vietnam|viet nam|vietnamese R R Y
WAL gb Wales|welsh R W R
YEM ye Yemen|yemeni R W K
ZMB zm Zambia|zambian G O K
ZWE zw Zimbabwe|zimbabwean Y G R`.split('\n');
export const EXTRA = ROWS.map((r) => {
  const m = r.match(/^(\w{3}) (\w\w) (.+) ([A-Z]) ([A-Z]) ([A-Z])$/);
  const [name, ...aliases] = m[3].split('|');
  return { code: m[1], iso: m[2].toUpperCase(), name, aliases: [name.toLowerCase().replace(/-/g, ' '), ...aliases], kit: { shirt: C[m[4]], shorts: C[m[5]], socks: C[m[6]] } };
});
