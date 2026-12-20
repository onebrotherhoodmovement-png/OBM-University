/* OBM INFINITY V1.2 · Knowledge taxonomy.
   A hand-authored map of disciplines, key concepts, prerequisites and the relationships between fields.
   It is a transparent lookup table, not a trained model: every connection shown to a learner traces back to a line in this file. */
(function(root){'use strict';
// D(id, name, school, strongTriggers, softTriggers, catalogAnchors, concepts("name::note"), prerequisites, extras)
const D=(id,name,school,t,s,a,c,pre,extra)=>({id,name,school,strong:t.split('|'),soft:s?s.split('|'):[],anchors:a.split('|'),
 concepts:c.split('|').map(x=>{const [n,d]=x.split('::');return {name:n.trim(),note:(d||'').trim()}}),prereqs:pre?pre.split(','):[],foundational:false,hazard:false,...extra});

const disciplines=[
D('math','Mathematics','science','math|mathematics|algebra|geometry|calculus|equation|equations|trigonometry|arithmetic|numeracy','','mathematics|algebra|calculus|geometry|trigonometry|linear algebra|precalculus|discrete mathematics',
 'Algebra and functions::Relationships between quantities, written as formulas.|Geometry and measurement::Shapes, areas, volumes and units.|Calculus and rates of change::How quantities change over time or space.|Proportional reasoning::Ratios, scaling and unit conversion.','',{foundational:true}),
D('stats','Statistics and Data Analysis','science','statistics|statistical|probability|data analysis|analyze data|analyse data|experiment design|survey','measure|measurement|data|sample|test results','statistics|probability|data analysis|statistical|hypothesis testing|experimental design|data science|biostatistics',
 'Sampling and uncertainty::How much a measurement can be trusted.|Hypothesis testing::Deciding whether a difference is real or chance.|Experimental design::Planning tests with fair comparisons and controls.|Visualizing data::Showing patterns honestly.','math',{foundational:true}),
D('physics','Physics','science','physics|thermodynamics|fluid|fluids|gravity|optics|electromagnetism|mechanics|pressure|radiation|heat transfer','force|forces|energy|heat|flow|motion|light|waves|temperature','physics|mechanics|thermodynamics|fluid mechanics|fluid dynamics|optics|heat transfer|electromagnetism|classical mechanics|statics|dynamics',
 'Forces and motion::How pushes, pulls and weight cause movement.|Energy conservation::Energy changes form but is not created from nothing.|Heat transfer and thermodynamics::How heat moves and what limits efficiency.|Fluids and pressure::How liquids and gases flow and push.|Light and radiation::How sunlight and other radiation carry energy.','math',{foundational:true}),
D('chemistry','Chemistry','science','chemistry|chemical|chemicals|molecule|molecules|compound|compounds|acid|disinfection|disinfect|contaminant|contaminants|chlorine|reaction|reactions','clean water|drinking water|purify|purification|ph|pollutant|pollutants|safe water','chemistry|general chemistry|organic chemistry|inorganic chemistry|analytical chemistry|physical chemistry|chemical reactions|environmental chemistry|water chemistry|electrochemistry',
 'Solutions and concentration::How much of a substance is dissolved in a liquid.|pH and acid-base chemistry::Acidity and how it changes reactions.|Disinfection chemistry::How chlorine and other agents inactivate germs.|Adsorption and filtration media::How materials like charcoal and clay capture contaminants.|Reactions and stability::What changes, what lasts, and why.','math',{foundational:true,hazard:true}),
D('biology','Biology and Microbiology','science','biology|microbiology|microbe|microbes|bacteria|pathogen|pathogens|virus|viruses|cell|cells|organism|organisms|genetics|e coli|ecosystem','germs|waterborne|disease|fermentation|fermenting|spoilage','biology|microbiology|bacteria|cell biology|molecular biology|genetics|ecology|pathogens|biochemistry|life science',
 'Pathogens and transmission::Which germs cause illness and how they spread.|Microbial growth::What bacteria need to multiply and what stops them.|Biofilms::Living layers on surfaces, helpful in some filters and harmful in others.|Ecosystems::How living things and their environment depend on each other.','chemistry',{}),
D('environment','Environmental Science','environment','environment|environmental|ecology|climate|sustainability|sustainable|pollution|watershed|conservation|waste|recycling|green','clean water|drinking water|resource|resources|natural','environmental science|environmental engineering|sustainability|climate change|ecology|pollution|water quality|environmental health|waste management|conservation|natural resources',
 'Water, soil and air quality::What is in the environment and how it is measured.|Pollution pathways::How contaminants travel from source to people.|Resource cycles::Water, carbon and nutrient loops.|Life-cycle thinking::Judging a solution by its whole footprint.','chemistry,biology',{}),
D('hydrology','Water Science and Treatment','environment','water|drinking water|clean water|safe water|hydrology|aquifer|well|wells|rainwater|filter|filters|filtration|sanitation|wastewater|purification|purify|desalination|groundwater|stormwater|plumbing water','river|rivers|lake|lakes|irrigation|bottle|tap','hydrology|water treatment|water purification|water quality|drinking water|wastewater|sanitation|water supply|groundwater|filtration|desalination|water resources|hydraulics|watershed|water and sanitation|water engineering',
 'Sources and contamination::Where water comes from and what can be in it.|Sedimentation and filtration::Letting particles settle and straining them out.|Disinfection::Inactivating germs that filtration misses.|Storage and distribution::Keeping treated water clean until it is used.|Testing and monitoring::Proving water is safe with measurements.','physics,chemistry',{hazard:true,neg:/\b(water ?colou?rs?|water polo|waterfall (?:model|method|methodology|project))\b/i,exclude:/\b(water ?colou?rs?|water polo|waterfall (?:model|method|methodology|project)|watercolou?r)\b/i}),
D('materials','Materials Science','engineering','material|materials|alloy|alloys|polymer|polymers|ceramic|ceramics|composite|composites|membrane|membranes|corrosion|clay|nanomaterials','durable|insulation|coating|strength','materials science|materials engineering|polymers|ceramics|composite materials|metallurgy|corrosion|nanomaterials|material properties|engineering materials|membranes',
 'Material properties::Strength, conductivity, porosity and durability.|Structure and behavior::How atomic and microscopic structure sets performance.|Corrosion and degradation::How materials wear out and how to slow it.|Selecting materials::Matching a material to cost, safety and use.','chemistry,physics',{}),
D('mecheng','Mechanical Engineering','engineering','mechanical engineering|mechanical|machine|machines|pump|pumps|engine|engines|gear|gears|mechanism|mechanisms|heat exchanger|prototype|mechatronics','design|thermal|build|device','mechanical engineering|machine design|mechanics of materials|thermodynamics|fluid mechanics|heat transfer|mechanical design|statics|engineering mechanics|mechatronics|pumps|engineering design',
 'Statics and loads::Why structures and parts hold or fail.|Fluid systems::Pumps, pipes, pressure and flow.|Thermal systems::Heat engines, collectors and exchangers.|Mechanism design::Levers, gears and moving parts.|Design for maintenance::Making things easy to repair.','physics,math',{}),
D('electrical','Electrical Engineering and Electronics','engineering','electrical|electricity|electronics|circuit|circuits|voltage|inverter|wiring|microcontroller|microcontrollers|arduino|power electronics|power systems','battery|batteries|sensor|sensors|current|power','electrical engineering|electronics|circuits|circuit analysis|power systems|electric power|electrical fundamentals|embedded systems|microcontrollers|power electronics|electric circuits',
 'Voltage, current and resistance::The three quantities that describe every circuit.|Power and energy::How fast energy is used or delivered.|Batteries and storage::Holding electrical energy for later.|Sensors and control::Measuring the world with electronics.|Electrical safety::Why shock and fire hazards demand code-compliant work.','physics,math',{hazard:true}),
D('energy','Energy Systems and Renewables','engineering','energy|solar|photovoltaic|photovoltaics|wind|renewable|renewables|battery storage|geothermal|biomass|biogas|off grid|offgrid|heating|cooling|power generation','efficiency|insulation|electricity bill|panels','solar energy|solar power|photovoltaic|renewable energy|wind energy|energy efficiency|energy storage|energy systems|biomass|geothermal|sustainable energy|solar thermal|home energy|off-grid|energy conversion|clean energy',
 'Energy conversion::Turning sunlight, wind or fuel into useful work.|Efficiency first::The cheapest energy is the energy you do not use.|Storage::Batteries, heat and water as stores of energy.|Sizing a system::Matching supply to the loads you actually have.|Passive design::Using orientation and thermal mass instead of machines.','physics',{hazard:true,neg:/\b(solar system|astronomy|cosmology|astrology)\b/i,exclude:/\b(solar system|astronomy|cosmology|astrology)\b/i}),
D('civil','Civil Engineering and Construction','engineering','civil engineering|construction|building|buildings|house|housing|shelter|infrastructure|bridge|structural|structure|architecture|concrete|foundation','home|road|roads|roof|walls|site','civil engineering|construction|structural engineering|building science|architecture|infrastructure|geotechnical|construction management|building design|structures|building construction',
 'Loads and structures::Forces buildings must carry.|Building envelope::Walls, roof and insulation as a system.|Site and drainage::How water and ground behave around a structure.|Codes and permits::Rules that protect occupants.','physics,math',{hazard:true}),
D('trades','Skilled Trades and Technical Careers','trades','trade|trades|plumbing|plumber|electrician|welding|welder|hvac|hvacr|carpentry|apprenticeship|technician|installation|install|repair|maintenance|handyman|diy','build|construct|tools|hands-on','plumbing|electrical trades|hvac|hvacr|welding|carpentry|apprenticeship|maintenance|technician|pipefitting|installation|building maintenance|refrigeration|machining|trade skills|industrial maintenance',
 'Reading plans and codes::Turning drawings into safe work.|Installation practice::Doing the work correctly the first time.|Troubleshooting::Finding the cause of a fault methodically.|Tools and safe work::Using equipment without injury.','',{hazard:true}),
D('manufacturing','Manufacturing and Design','engineering','manufacture|manufacturing|prototype|prototyping|fabrication|3d printing|cad|product design|engineering design|lean|supply chain','quality|design|produce','manufacturing|product design|engineering design|cad|computer aided design|3d printing|additive manufacturing|prototyping|quality control|lean manufacturing|supply chain|industrial engineering',
 'Design for manufacture::Making a design easy to produce repeatedly.|Prototyping::Building cheap early versions to learn quickly.|Quality control::Checking that every unit meets the standard.|Supply chains::Getting materials and parts reliably.','mecheng',{}),
D('cs','Computer Science and Programming','technology','programming|coding|code|software|computer science|computing|python|javascript|algorithm|algorithms|developer|web development|website|app development','app|apps|web|computer|data','computer science|programming|software development|software engineering|python|javascript|algorithms|data structures|web development|computer programming|computing',
 'Algorithms::Step-by-step procedures for solving problems.|Data structures::Organizing information so it can be used fast.|Software design::Structuring programs so they can change.|Web and apps::Building things people use on phones and browsers.','math',{exclude:/\b(linear programming|integer programming)\b/i}),
D('ai','Artificial Intelligence and Machine Learning','technology','ai|artificial intelligence|machine learning|neural network|neural networks|deep learning|chatbot|llm|generative ai','automation|model|models|prediction','artificial intelligence|machine learning|deep learning|neural networks|generative ai|data science|natural language processing|computer vision',
 'Learning from data::Finding patterns instead of writing every rule.|Model evaluation::Testing whether a model actually works.|Bias and fairness::How data can encode unfair outcomes.|Responsible use::Knowing where AI should not be trusted.','cs,math,stats',{}),
D('robotics','Robotics and Automation','engineering','robot|robots|robotics|automation|autonomous|drone|drones|control systems|industrial automation','sensor|sensors|motor|motors','robotics|automation|control systems|mechatronics|autonomous|industrial automation|robot',
 'Sensing and actuation::How machines perceive and move.|Control loops::Using feedback to hold a target.|Planning::Choosing sequences of actions.','electrical,mecheng,cs',{}),
D('security','Cybersecurity and Digital Safety','technology','cybersecurity|hacking|encryption|phishing|scam|scams|password|passwords|online safety|information security|privacy','security|safe online','cybersecurity|information security|network security|cryptography|privacy|ethical hacking|digital safety|security awareness|cyber security',
 'Threat modeling::Thinking like an attacker to find weak points.|Authentication::Proving who you are.|Encryption::Keeping information private.|Scams and social engineering::How people are tricked.','cs',{}),
D('business','Business and Entrepreneurship','business','business|startup|entrepreneur|entrepreneurship|company|small business|revenue|profit|business plan|customers','sell|selling|store|plan|income','entrepreneurship|business plan|small business|business management|business fundamentals|startup|business strategy|operations management|business',
 'Value proposition::Why a customer would pay.|Business model::How the venture earns more than it spends.|Operations::Delivering reliably.|Customer discovery::Learning what people need before building.','finance',{}),
D('marketing','Marketing and Sales','business','marketing|brand|branding|advertising|sales|social media|seo|audience','customers|promote','marketing|digital marketing|branding|sales|social media marketing|advertising|content marketing|market research',
 'Audience and positioning::Who it is for and what makes it different.|Messaging::Saying it clearly.|Channels::Where the audience pays attention.|Measuring results::Knowing what worked.','business,communication',{}),
D('finance','Finance and Economics','business','finance|financial|budget|budgeting|invest|investing|economics|economy|accounting|bookkeeping|loan|credit|taxes|personal finance','money|saving|savings|cost|costs|price','personal finance|financial literacy|accounting|economics|microeconomics|macroeconomics|investing|corporate finance|bookkeeping|financial management',
 'Budgeting and cash flow::Tracking what comes in and goes out.|Compound growth::Why time and rate matter.|Risk and return::What a gain costs in uncertainty.|Costs and incentives::How prices steer behavior.','math',{}),
D('bitcoin','Bitcoin and Digital Economics','bitcoin','bitcoin|btc|satoshi|satoshis|blockchain|crypto|cryptocurrency|wallet|lightning network','digital money|self custody|ledger','bitcoin|blockchain|cryptocurrency|digital currency|cryptography|decentralized|digital assets|distributed ledger',
 'Self-custody::Holding your own keys and why that matters.|Proof of work::How the network agrees without a central party.|Wallet security::Protecting keys and recovery phrases.|Scarcity and money::Why fixed supply changes incentives.','cs,finance',{}),
D('management','Leadership and Management','leadership','lead|leadership|manage|management|team|teams|project management|volunteers|organization','organize|coordinate|project|projects','leadership|project management|team management|management|organizational behavior|people management|strategic management|change management',
 'Vision and goals::Where the group is going and why.|Delegation and teams::Getting work done through others.|Planning and scheduling::Sequencing work and resources.|Decision making::Choosing under uncertainty.','',{}),
D('psychology','Psychology and Human Behavior','leadership','psychology|behavior|behaviour|motivation|habits|mental health|emotion|emotions|mindset|cognition|trauma|resilience|emotional intelligence','mind|stress|learning','psychology|behavioral science|cognitive psychology|social psychology|mental health|positive psychology|emotional intelligence|human behavior|neuroscience',
 'Emotion and regulation::Managing strong feelings.|Motivation and habits::What makes behavior stick.|Group behavior::How people act together.|Cognitive biases::Predictable errors in thinking.','',{}),
D('peace','Nonviolence and Peacebuilding','humanity','nonviolence|nonviolent|peace|peacebuilding|conflict|conflicts|violence|reconciliation|mediation|restorative|forgiveness|de-escalation|de escalation|brotherhood','justice|community conflicts|unity|reconcile','nonviolence|nonviolent|peace education|peacebuilding|conflict resolution|conflict management|peaceful conflict|mediation|negotiation|restorative justice|peace studies|de-escalation',
 'Principles of nonviolence::Using moral strength instead of force.|Mediation and negotiation::Helping parties reach agreement.|De-escalation::Lowering tension before harm.|Restorative practice::Repairing harm and rebuilding trust.|Movement strategy::How organized nonviolent action succeeds.','psychology',{exclude:/\b(merge conflicts?|github|gitlab|source control|code reviews?|software conflicts?)\b/i}),
D('society','Sociology, Community and Civics','society','sociology|community|communities|society|neighborhood|culture|civic|civics|government|public policy|inequality|poverty|social work|community development','social|public|citizen','sociology|community development|social science|civics|public policy|social work|community organizing|anthropology|political science|urban studies',
 'Institutions::The rules and organizations people live under.|Community organizing::Building shared power.|Inequality and access::Who gets resources and why.|Culture::Shared meanings and habits.','',{}),
D('health','Public Health and Wellbeing','health','health|public health|disease|diseases|hygiene|epidemiology|wellness|first aid|outbreak|illness|global health','safe water|clean water|sanitation|drinking water|safety|healthy','public health|epidemiology|hygiene|sanitation|health promotion|global health|wellness|first aid|occupational safety|environmental health|health education',
 'Prevention::Stopping illness before it starts.|Disease transmission::Routes by which illness spreads.|Hygiene and sanitation::Everyday barriers against infection.|Health communication::Helping people act on advice.','biology,stats',{}),
D('nutrition','Food Science and Nutrition','health','food|nutrition|diet|cooking|preserve|preservation|canning|spoilage|fermenting|food safety|food storage|dietetics','refrigeration|pantry|harvest|storage|meals','nutrition|food science|food safety|food preservation|dietetics|culinary|cooking|food processing|food storage',
 'Food safety::Preventing foodborne illness.|Preservation::Slowing spoilage with heat, drying, salt, acid or cold.|Nutrients::What the body needs.|Food chemistry::How cooking and storage change food.','chemistry,biology',{hazard:true}),
D('agriculture','Agriculture and Gardening','environment','farm|farming|agriculture|crops|garden|gardening|soil|livestock|compost|permaculture|seeds|horticulture|beekeeping|honey|bees|poultry|chickens','irrigation|plants|growing','agriculture|agronomy|horticulture|soil science|sustainable agriculture|crop|farming|gardening|permaculture|animal science|aquaculture',
 'Soil health::The living ground crops grow in.|Water for crops::Irrigation and conservation.|Crop planning::What to grow, when.|Pest and disease management::Protecting yield with fewer chemicals.','biology,environment',{}),
D('education','Education and Teaching','education','teach|teaching|teacher|curriculum|tutor|classroom|mentor|mentoring|literacy|instruction|instructional design|pedagogy|lesson planning','train|training|school|workshop|lesson','teaching|instructional design|curriculum|pedagogy|education|educational psychology|classroom management|learning design|adult education|mentoring',
 'How people learn::Memory, practice and feedback.|Curriculum design::Sequencing what is taught.|Assessment::Checking what was learned.|Mentoring::Guiding someone over time.','psychology',{}),
D('communication','Communication and Languages','languages','communicate|communication|public speaking|writing|language|languages|listening|negotiation|storytelling|english|spanish|rhetoric','speak|write|persuade|message','communication|writing|public speaking|language learning|english|spanish|technical writing|rhetoric|interpersonal communication|storytelling|listening skills',
 'Clear writing::Saying one thing at a time, plainly.|Active listening::Hearing before replying.|Persuasion and framing::Choosing how to present an idea.|Cross-cultural communication::Meaning across backgrounds.','',{}),
D('ethics','Ethics and Philosophy','arts','ethics|ethical|moral|morality|philosophy|values|virtue|wisdom|critical thinking|logic|theology','responsibility|purpose|meaning|faith|character','ethics|philosophy|moral|applied ethics|critical thinking|logic|bioethics|business ethics|religion|theology',
 'Duties and consequences::Judging actions by rules and outcomes.|Dignity and rights::What every person is owed.|Critical reasoning::Spotting weak arguments.|Responsibility in invention::Who bears the risk of new technology.','',{}),
D('history','History and Culture','arts','history|historical|heritage|civilization|civil rights|african american|black history|cultural studies|world history','culture|movement|ancestors','history|african american|black history|civil rights|cultural studies|world history|american history|cultural heritage|anthropology',
 'Sources and evidence::How we know what happened.|Movements and change::How societies were transformed.|Legacy and memory::How the past shapes now.','',{}),
D('systems','Systems Thinking and Research Methods','leadership','systems thinking|design thinking|problem solving|innovation|invention|invent|research methods|scientific method|systems engineering|research','solve|solution|solutions|new idea|discover|discovery','systems thinking|design thinking|problem solving|innovation|critical thinking|creative thinking|research methods|systems engineering|invention|scientific method',
 'Framing the problem::Defining what success means before building.|Hypotheses and tests::Turning ideas into checkable claims.|Feedback loops::How parts of a system affect each other.|Iterating::Learning from small, fast tries.','',{}),
D('earth','Earth and Space Science','science','astronomy|geology|earth science|meteorology|oceanography|planetary science|astrophysics|solar system|space|planets','weather|atmosphere|ocean|climate science|stars|rocks','astronomy|geology|earth science|meteorology|oceanography|planetary science|climate science|astrophysics|solar system|space science',
 'Weather and climate::Short and long patterns in the atmosphere.|Earth materials::Rocks, soils and water underground.|The solar system::Planets, the Sun and orbits.','physics',{}),
D('safety','Safety and Risk','trades','osha|workplace safety|occupational safety|risk assessment|hazard|hazards|ppe|fire safety|emergency management|disaster preparedness|safety training','safety|danger|emergency|risk|codes|regulation','occupational safety|workplace safety|osha|risk management|hazard|emergency management|fire safety|electrical safety|safety training|disaster preparedness|risk assessment',
 'Hazard identification::Finding what can hurt people.|Controls::Eliminating, reducing or guarding against a hazard.|Standards and codes::Rules distilled from past accidents.|Emergency response::What to do when something goes wrong.','',{})
];
const byId=Object.fromEntries(disciplines.map(d=>[d.id,d]));

// Relationships. kind: F foundation (a is a foundation for b), A application (a is applied in b), S shared principle, C complement, X human or social context.
const kinds={F:{label:'Foundation for',w:.7},A:{label:'Applied in',w:.9},S:{label:'Shared principle',w:1},C:{label:'Complements',w:.6},X:{label:'Context for',w:.4}};
const edgeLines=`math>physics|F|Algebra, geometry and calculus describe forces, flow and energy quantitatively.
math>stats|F|Probability and algebra are the language of measuring uncertainty.
math>chemistry|F|Ratios, logarithms and unit conversion underpin concentrations, pH and reaction calculations.
math>cs|F|Logic, functions and discrete mathematics underpin algorithms.
math>electrical|F|Circuit analysis uses algebra, complex numbers and calculus.
math>finance|F|Interest, growth and risk are mathematical models.
physics>mecheng|F|Statics, fluid mechanics and thermodynamics underpin machine and system design.
physics>electrical|F|Charge, fields and energy conservation underlie circuits and power.
physics>energy|F|Heat transfer, radiation and conversion efficiency determine how energy systems perform.
physics>hydrology|S|Pressure, flow and gravity govern how water moves through filters, pipes and aquifers.
physics>materials|F|Mechanical, thermal and electrical properties come from physical laws.
physics>civil|F|Loads, statics and heat flow shape structures and buildings.
physics>earth|F|Weather, orbits and geology follow physical laws.
chemistry>biology|F|Biological processes are chemical reactions in living systems.
chemistry>hydrology|S|Dissolved contaminants, disinfection and filtration media are chemistry problems.
chemistry>materials|F|Bonding and reactions determine material properties and corrosion.
chemistry>environment|F|Pollutant behavior in water, soil and air follows chemical principles.
chemistry>nutrition|S|Food preservation and spoilage are driven by chemical reactions and acidity.
chemistry>safety|C|Handling chemicals, disinfectants and fuels requires hazard knowledge.
biology>hydrology|S|Pathogens and biological treatment, such as the living layer in sand filters, shape water safety.
biology>health|F|Disease transmission and prevention rest on microbiology.
biology>nutrition|S|Spoilage organisms and fermentation are microbiology.
biology>agriculture|F|Crops, soil life and pests are biological systems.
environment>hydrology|A|Watershed and ecosystem health determine source-water quality.
environment>energy|C|Resource use and emissions frame the case for renewable choices.
environment>agriculture|S|Farming interacts with soil, water and climate.
hydrology>health|A|Safe water and sanitation are primary public-health protections.
hydrology>civil|A|Water supply, drainage and storage are infrastructure.
hydrology>trades|A|Plumbing, pumps and installation put water systems into practice.
hydrology>agriculture|X|Irrigation and water conservation sustain crops.
materials>hydrology|A|Filter media, membranes, ceramics and clay determine what a filter removes and how long it lasts.
materials>energy|A|Photovoltaic, battery and insulation performance depends on material choices.
materials>mecheng|S|Material strength and fatigue limit what a design can do.
materials>manufacturing|A|Choosing and processing materials is central to making things.
mecheng>energy|A|Heat engines, pumps and collectors convert and move energy.
mecheng>hydrology|A|Pumps, gravity-fed layouts and pressure vessels move and contain water.
mecheng>trades|A|Skilled trades install, maintain and repair mechanical systems.
mecheng>manufacturing|A|Mechanical design becomes real through manufacturing.
mecheng>robotics|F|Robots are mechanisms driven by actuators and control.
electrical>energy|A|Solar arrays, batteries and inverters are electrical systems.
electrical>robotics|F|Sensors, motors and power electronics make robots work.
electrical>trades|A|Licensed electricians turn designs into safe installations.
electrical>cs|C|Microcontrollers and sensors connect hardware to software.
electrical>safety|C|Electrical and battery hazards require code-compliant practice.
energy>civil|C|Building orientation, insulation and loads determine home energy needs.
energy>trades|A|Installing and maintaining solar, heating and wiring are skilled trades.
energy>finance|X|Payback, financing and incentives decide whether energy projects happen.
civil>trades|A|Builders and tradespeople carry out civil and building designs.
civil>safety|C|Construction sites and occupied buildings require hazard control.
trades>safety|C|Codes, protective equipment and hazard control keep installations safe.
safety>health|C|Injury and illness prevention share methods and goals.
stats>ai|F|Machine learning is statistics applied at scale.
stats>environment|C|Environmental monitoring depends on sampling and error analysis.
stats>health|F|Epidemiology depends on statistics.
stats>hydrology|C|Water-quality testing needs sampling and detection limits.
systems>stats|C|Research methods rely on experimental design and honest data analysis.
systems>mecheng|S|Design thinking structures requirement, prototype and test cycles.
systems>manufacturing|A|Iterative design drives product development.
systems>business|A|Problem solving and innovation drive new ventures.
cs>ai|F|AI systems are software built on algorithms.
cs>security|F|Securing systems requires understanding how software works.
cs>business|A|Software shapes how modern businesses operate.
cs>bitcoin|F|Bitcoin is software, cryptography and networking.
cs>robotics|F|Robots run on software.
ai>robotics|A|Learning and planning let machines act in uncertain settings.
ethics>ai|C|Responsible AI needs ethical reasoning about harm and fairness.
ethics>systems|C|Research and invention carry responsibilities to the people affected.
security>bitcoin|C|Protecting keys and avoiding scams is central to holding digital money.
finance>bitcoin|S|Money, scarcity and incentives are the economic core of Bitcoin.
finance>business|F|A business must understand its costs, cash and risk.
business>marketing|A|Reaching customers turns a product into a business.
business>management|S|Running a business means leading people and projects.
business>manufacturing|A|Making products at scale needs cost, quality and supply planning.
communication>marketing|F|Marketing is communication aimed at a decision.
communication>business|C|Clear communication underlies selling, hiring and negotiating.
communication>peace|S|Listening, framing and dialogue are core mediation skills.
communication>education|S|Teaching is communication over time.
psychology>peace|F|Understanding fear, anger and group behavior is the basis of de-escalation.
psychology>education|F|How people learn guides how to teach.
psychology>management|S|Motivation and group behavior shape leadership.
peace>society|A|Peacebuilding works through communities and institutions.
peace>ethics|S|Nonviolence rests on moral claims about human dignity.
peace>history|S|Nonviolent movements offer tested strategies and lessons.
peace>education|A|Peace education teaches conflict skills to every age.
society>history|S|Social structures are the product of history.
society>health|C|Social conditions shape health outcomes.
society>education|C|Schools and communities shape each other.
society>management|X|Community projects need organization and leadership.
education>management|C|Training programs need planning and leadership.
nutrition>health|A|Diet and food safety directly affect health.
nutrition>agriculture|C|Food starts on the farm.
agriculture>environment|S|Soil, water and climate are shared concerns.
earth>environment|F|Climate, geology and water cycles frame environmental questions.
earth>energy|C|Weather and climate set solar, wind and water resources.
history>ethics|S|History tests moral ideas against real consequences.`;
const edges=edgeLines.split('\n').map(l=>{const [pair,kind,why]=l.split('|');const [from,to]=pair.split('>');return {from,to,kind,why}});
const adjacency=Object.fromEntries(disciplines.map(d=>[d.id,[]]));
for(const e of edges){adjacency[e.from].push({id:e.to,edge:e,dir:'out'});adjacency[e.to].push({id:e.from,edge:e,dir:'in'})}

// Constraints detected in a goal. `strip` removes the matched words so "without electricity" does not trigger Electrical Engineering.
const constraints=[
 {id:'no-electricity',re:/\b(?:without|no|zero|lacking|minus|free of)\s+(?:any\s+|the\s+)?(?:electricity|electric(?:al)? power|grid power|mains power|power|a power grid|the grid|power grid)\b|\boff[- ]?grid\b|\bnon[- ]electric\b/i,strip:true,
  boost:{physics:.7,mecheng:.6,materials:.6,trades:.9},note:'No grid electricity: favor passive, gravity-fed, thermal and human-powered approaches, plus sunlight and fuel where available.'},
 {id:'low-cost',re:/\b(?:low[- ]cost|cheap|cheaply|affordable|inexpensive|on a budget|low budget)\b/i,strip:false,boost:{finance:.4,trades:.2},note:'Low cost: favor locally available materials, simple parts and easy maintenance.'},
 {id:'remote',re:/\b(?:rural|village|villages|remote|developing countr(?:y|ies)|disaster|emergency|refugee|camp)\b/i,strip:false,boost:{health:.4,civil:.3,trades:.2},note:'Remote or emergency setting: supply chains, spare parts and local training matter as much as the design.'},
 {id:'safety-critical',re:/\b(?:drinking|food|medicine|medical|gas|fuel|battery|batteries|electrical|chemical|chemicals)\b/i,strip:false,boost:{},note:'Safety-critical: mistakes can harm people. Follow standards, qualified professionals and local regulations.'}
];
// Disciplines whose work can injure people automatically bring Safety and Risk into the picture.
const hazardIds=disciplines.filter(d=>d.hazard).map(d=>d.id);

const api={disciplines,byId,edges,kinds,adjacency,constraints,hazardIds};
if(typeof module==='object'&&module.exports)module.exports=api;else (root.KF=root.KF||{}).taxonomy=api;
})(typeof self==='object'?self:globalThis);
