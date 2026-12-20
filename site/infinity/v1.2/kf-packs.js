/* OBM INFINITY V1.2 · Discovery domain packs.
   Hand-written starting points for common practical problems. Each item carries an evidence tier:
     educational  - a suggestion for learning or exploring; not a claim that it works
     hypothesis   - an untested idea worth investigating; explicitly speculative
     reference    - an approach widely documented by public-health, engineering or scientific bodies. OBM has NOT independently
                    validated it; the learner must verify it against the named kind of source before relying on it.
   Nothing here is a finding by OBM. References are named by organization or standard only; no links are invented.
   Experiments are limited to low-risk observation. Anything involving health, fire, electricity or pressure says so. */
(function(root){'use strict';
const KF=root.KF=root.KF||{};
const E='educational',H='hypothesis',R='reference';
const PACKS=[
{
 id:'water',name:'Clean water',match:['water','drinking','filter','purify','purification','sanitation','well','rainwater','contaminat'],
 disciplines:['hydrology','chemistry','environment','physics','mecheng','materials','trades','biology','health'],
 safety:['Treat all untreated water as unsafe to drink. Home tests below judge appearance only; they cannot show that water is free of germs or chemicals.',
  'Never taste-test water to see if a method worked. Use a certified lab test for any water meant for drinking.',
  'Boiling and chlorine involve heat and chemicals: follow the guidance of your local health authority and never mix cleaning products.'],
 questions:[
  'What contaminants are likely in this source (germs, particles, dissolved chemicals, salts), and which methods address each?',
  'Which approaches work without grid electricity: gravity, sunlight, heat, hand power?',
  'How much clean water per person per day is needed, and how fast can a method deliver it?',
  'How will the system be kept clean and maintained with local skills and parts?',
  'What would count as evidence that the water is safe, and who can test it?'],
 solutions:[
  {t:'Sedimentation followed by sand or biosand-style filtration',tier:R,note:'Removes particles and part of the germ load. Described by public-health and water-engineering bodies; it does not make water safe alone.',ref:'Public-health and WASH guidance (for example WHO household water treatment guidance)',needs:['physics','materials','trades']},
  {t:'Boiling or other heat treatment as a final germ-inactivation step',tier:R,note:'Widely recommended where the fuel supply is reliable. Does not remove chemicals or salts.',ref:'WHO / national health agency guidance',needs:['chemistry','biology']},
  {t:'Sunlight-based disinfection in clear containers (solar disinfection)',tier:R,note:'Documented for small batches of clear water. Effectiveness depends on clarity, sunlight and container; verify the conditions in the guidance.',ref:'WHO / household water treatment literature',needs:['physics','chemistry']},
  {t:'Small-scale chlorination with correctly dosed, labeled products',tier:R,note:'Dose and contact time matter and depend on the product and water clarity. Follow the product label and local health advice.',ref:'WHO / national health agency guidance',needs:['chemistry','health']},
  {t:'Ceramic or membrane-style filter elements made from local materials',tier:H,note:'Local clay formulations may vary widely in pore size and strength. Whether a given design removes germs is unknown until tested.',ref:'',needs:['materials','trades']},
  {t:'Solar still or condensation-based collection for brackish or muddy water',tier:H,note:'Physically plausible, but output per square meter is usually small. Worth modelling before building.',ref:'',needs:['physics','mecheng']},
  {t:'Design a gravity-fed multi-barrier layout (settle, filter, disinfect, store)',tier:E,note:'A good learning project that combines several fields. Treat any build as a prototype until tested.',ref:'',needs:['mecheng','trades']}],
 experiments:[
  {t:'Clarity comparison: pour the same muddy water through different layers (cloth, sand, gravel, charcoal) and record how clear it looks over time.',safe:'Do not drink any of it. Clarity is not safety.',measure:'Turbidity by eye, or a clear-tube “see-through” depth mark.'},
  {t:'Flow-rate test: measure how many liters per hour a gravity setup delivers with a fixed starting water height.',safe:'Use clean tap water for flow tests so nothing contaminated is handled.',measure:'Liters per hour; compare as the filter clogs.'},
  {t:'Evaporation/condensation test with a covered container in sunlight: measure how much water collects per hour.',safe:'Use clean tap water plus salt or dirt for the test and do not drink the result.',measure:'Milliliters per hour per square meter of surface.'}],
 evidence:['Independent laboratory test results for germs and chemicals on the finished water.',
  'Repeated trials across seasons and water sources, not one good day.',
  'Published data from a recognized water-quality or public-health body for the method used.',
  'Long-term maintenance records: how often it clogs, how it fails and what that does to safety.'],
 feasibility:['Cost of materials and who can obtain them locally.','Skills needed to build and repair (plumbing, masonry, basic tools).','Space, sunlight and fuel availability.','Local rules for water supply and health. A health department can advise.']
},
{
 id:'solar-home',name:'Home energy and solar',match:['solar','photovoltaic','panel','panels','battery','inverter','off grid','off-grid','generator','wind','energy','electric','heating'],
 disciplines:['energy','physics','electrical','mecheng','materials','trades','civil','environment','finance'],
 safety:['Household electrical work can cause fire, shock and death. Hire a licensed electrician for anything connected to a building.','Batteries can overheat and burn. Use certified equipment and ventilation as specified by the maker.','Roof and ladder work carries fall risk. Use proper fall protection or hire a professional.'],
 questions:['How much energy does the home use, and when?','Which loads can be reduced or shifted before generating more?','Which technologies fit the site (sun, wind, shade, roof, climate)?','What do local codes, permits and utilities require?','What is the full cost over its lifetime, and when does it pay back?'],
 solutions:[
  {t:'Measure and reduce demand first (efficiency, insulation, controls)',tier:R,note:'Commonly recommended by energy agencies as the cheapest first step.',ref:'National energy agencies and building-efficiency guidance',needs:['energy','civil']},
  {t:'Grid-tied rooftop solar installed to local code',tier:R,note:'Mature technology, installed by licensed professionals. Savings depend on rates, sun and incentives.',ref:'National energy laboratories and local utility guidance',needs:['energy','electrical','trades']},
  {t:'Solar water heating or passive solar design',tier:R,note:'Well documented for suitable climates. Performance depends on orientation and climate.',ref:'Energy agency guidance',needs:['physics','mecheng','civil']},
  {t:'Small off-grid system sized for essential loads',tier:E,note:'A useful learning exercise in load calculation. Building one needs qualified help.',ref:'',needs:['electrical','energy']},
  {t:'Community or shared solar for people who cannot install their own',tier:H,note:'Could widen access, but programs and rules vary widely; the benefit for a specific community is unproven here.',ref:'',needs:['finance','society']}],
 experiments:[{t:'Track your own household energy use for two weeks and chart it by time of day.',safe:'Read the meter or a plug-in monitor; do not open any electrical equipment.',measure:'kWh per day and peak hours.'},
  {t:'Measure sunlight hours at your site: note when direct sun reaches the proposed spot through the day.',safe:'Stay on the ground; do not climb to measure.',measure:'Hours of direct sun in each season.'}],
 evidence:['Your measured energy use and site sunlight data.','Quotes and performance data from licensed installers.','Independent performance data for the exact equipment.','Local code and utility requirements in writing.'],
 feasibility:['Upfront cost and financing.','Roof or land suitability.','Permits and inspection.','Maintenance and warranty.']
},
{
 id:'food',name:'Food preservation and nutrition',match:['preserve','preserving','canning','pickling','fermenting','storage','pantry','garden','nutrition','drying','dehydrate','root cellar','food'],
 disciplines:['nutrition','chemistry','biology','health','agriculture','safety'],
 safety:['Home canning and fermenting can grow dangerous bacteria if done wrongly. Follow current tested recipes from a national extension service or health agency.','Do not invent preservation methods for low-acid foods. Botulism cannot be detected by smell or taste.'],
 questions:['What makes food spoil, and which factors (water, acidity, temperature, oxygen, salt) can be controlled?','Which methods suit which foods safely?','How long can each be stored and how will you know it is no longer safe?','What nutrients are kept or lost?'],
 solutions:[
  {t:'Use tested recipes and times from a university extension or national food-safety agency',tier:R,note:'Standard advice; tested processes exist for canning, drying and freezing.',ref:'National food-safety agencies and university extension services',needs:['chemistry','biology']},
  {t:'Drying, salting and refrigeration/freezing',tier:R,note:'Long established. Details matter by food type.',ref:'Food-safety agency guidance',needs:['chemistry','nutrition']},
  {t:'Fermentation with clear acidity and salt guidance',tier:R,note:'Documented, but needs reliable recipes and observation.',ref:'Extension service guidance',needs:['biology','chemistry']},
  {t:'Design a household food-storage plan with inventory and rotation',tier:E,note:'A practical learning project.',ref:'',needs:['nutrition']}],
 experiments:[{t:'Compare how fast cut apple slices brown with lemon juice, salt water, or nothing.',safe:'Do not eat samples left out for days.',measure:'Photos at fixed times and a simple color chart.'}],
 evidence:['Published, tested processing times from a food-safety authority.','Lab testing if you plan to sell food.','Consistent results with measured acidity or salt levels.'],
 feasibility:['Equipment and storage space.','Time and skill to follow recipes exactly.','Local rules on selling home-preserved food.']
},
{
 id:'peace',name:'Community peace and conflict resolution',match:['nonviolence','conflict','peace','mediation','violence','reconciliation','community','mentoring'],
 disciplines:['peace','society','psychology','communication','ethics','history','education','management'],
 safety:['Do not put yourself between people in a violent situation. Call emergency services where there is danger.','Mediation is not a substitute for protection from abuse. Seek qualified help.'],
 questions:['What drives the conflict (needs, power, history, misunderstanding)?','Which nonviolent methods have been used historically in similar situations, and what happened?','Who must be at the table, and who is not being heard?','How would you know it is working?'],
 solutions:[
  {t:'Study documented nonviolent movements and what their organizers wrote about method',tier:E,note:'Learning from history. Past results do not guarantee future ones.',ref:'',needs:['history','peace']},
  {t:'Learn mediation and active-listening skills through a trained program',tier:R,note:'Mediation and restorative practices are widely taught; outcomes depend on the people and context.',ref:'Community mediation centers and conflict-resolution programs',needs:['communication','psychology']},
  {t:'Start a small mentoring or dialogue circle with clear ground rules',tier:H,note:'Plausible and widely tried, but the effect on a particular community is uncertain until you try and measure.',ref:'',needs:['education','society']}],
 experiments:[{t:'Run a short listening exercise with willing friends: each person restates the other’s view before replying; note what changes.',safe:'Only with willing participants, on a low-stakes topic.',measure:'Participants’ own ratings of feeling heard.'}],
 evidence:['Participant feedback collected consistently.','Comparison with a similar group not taking part.','Independent review for any claim about reducing violence.'],
 feasibility:['Trained facilitators.','Safe, neutral meeting space.','Time commitment and ongoing leadership.']
}];
const api={PACKS,TIERS:{educational:{id:E,label:'Educational suggestion',blurb:'A way to learn or explore. It is not a claim that this works.'},hypothesis:{id:H,label:'Speculative hypothesis',blurb:'An untested idea. It might not work; testing it is the point.'},reference:{id:R,label:'Established reference (verify)',blurb:'Widely documented by recognized bodies, but not independently tested by OBM. Check the named source before relying on it.'}}};
if(typeof module==='object'&&module.exports)module.exports=api;else KF.packs=api;
})(typeof self==='object'?self:globalThis);
