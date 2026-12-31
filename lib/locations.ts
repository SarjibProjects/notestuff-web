// ISO 3166-1 alpha-2 codes. Store stable codes independently of display names.
export const countries = "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(" ");

export type Locations = {
  origin_country:string;
  origin_city:string;
  residence_country:string;
  residence_city:string;
};

export function accountLocations(account:{created_at?:string;user_metadata?:Record<string,unknown>}):Locations {
  const data=account.user_metadata ?? {};
  const read=(key:string)=>typeof data[key]==="string"?data[key].trim():"";
  const country=read("origin_country").toUpperCase();
  // Defaults only apply to pre-rollout accounts. Never infer origin from residence.
  const legacy=!country && !!account.created_at && Date.parse(account.created_at)<Date.parse("2026-12-31T06:17:02.668Z");
  return {
    origin_country:legacy||country==="NEPAL"?"NP":country,
    origin_city:read("origin_city")||(legacy?"Kathmandu":""),
    residence_country:read("residence_country").toUpperCase(),
    residence_city:read("residence_city")
  };
}

export function formLocations(form:FormData,registration=false):Locations|null {
  const read=(name:string)=>String(form.get(name)??"").trim();
  const origin_country=read("origin_country"),origin_city=read("origin_city");
  const residence_country=read("residence_country"),residence_city=read("residence_city");
  if(!countries.includes(origin_country)||!origin_city||origin_city.length>100)return null;
  if(registration||residence_country||residence_city){
    if(!countries.includes(residence_country)||!residence_city||residence_city.length>100)return null;
  }
  return {origin_country,origin_city,residence_country,residence_city};
}
