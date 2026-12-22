'use strict';
const PORTALS=[
{title:'USAJOBS',group:'National',description:'Federal government employment, including public hiring opportunities and federal internships.',url:'https://www.usajobs.gov/',kind:'Federal jobs',type:'portal',reviewed:'2026-12-22'},
{title:'CareerOneStop',group:'National',description:'U.S. Department of Labor-sponsored job search, career planning and training tools.',url:'https://www.careeronestop.org/',kind:'Nationwide job search',type:'portal',reviewed:'2026-12-22'},
{title:'Apprenticeship Job Finder',group:'Apprenticeships',description:'Discover paid apprenticeship opportunities. Check program eligibility and registration details.',url:'https://www.apprenticeship.gov/apprenticeship-job-finder',kind:'Apprenticeships',type:'portal',reviewed:'2026-12-22'},
{title:'NCWorks Online',group:'North Carolina',description:'North Carolina job search, training and workforce support. Account may be needed to apply.',url:'https://www.ncworks.gov/',kind:'State jobs network',type:'portal',reviewed:'2026-12-22'},
{title:'Work for NC',group:'North Carolina',description:'Official North Carolina state government roles, university and local government employment links.',url:'https://oshr.nc.gov/work-nc',kind:'Public employment',type:'portal',reviewed:'2026-12-22'},
{title:'JoinNC',group:'North Carolina',description:'Search temporary employment opportunities with North Carolina state government agencies.',url:'https://oshr.nc.gov/work-nc/joinnc',kind:'Temporary jobs',type:'portal',reviewed:'2026-12-22'},
{title:'American Job Centers',group:'Career support',description:'Find local assistance with employment, training, résumé preparation and job search.',url:'https://cloudfront.careeronestop.org/LocalHelp/AmericanJobCenters/american-job-centers.aspx',kind:'Career assistance',type:'portal',reviewed:'2026-12-22'},
{title:'Veterans employment resources',group:'Career support',description:'Department of Labor career resources for veterans and transitioning service members.',url:'https://www.dol.gov/agencies/eta/jobs-for-veterans-act',kind:'Veteran support',type:'portal',reviewed:'2026-12-22'},
{title:'Occupational Outlook Handbook',group:'Career support',description:'Explore occupations, common education requirements and job-search resources.',url:'https://www.bls.gov/ooh/how-to-find-a-job/',kind:'Career exploration',type:'portal',reviewed:'2026-12-22'}
];
const SKILLS=['Technology','Problem solving','Communication','Organization','Numbers','Hands-on work','Customer service','Leadership','Health & care','Writing','Driving & logistics','Design','Teaching','Attention to detail'];
const PATHS=[
{title:'IT support',skills:['Technology','Problem solving','Customer service','Communication'],topics:['Computer fundamentals','Networking','Troubleshooting','Cybersecurity basics'],keyword:'IT support',note:'Entry requirements vary; study and practice troubleshooting.'},
{title:'Software development',skills:['Technology','Problem solving','Design','Attention to detail'],topics:['Programming','Web development','Databases','Git'],keyword:'Software Developer',note:'Build a portfolio; employers may require experience or formal study.'},
{title:'Logistics & warehouse',skills:['Driving & logistics','Organization','Hands-on work','Attention to detail'],topics:['Supply chain','Inventory management','Workplace safety','Spreadsheet skills'],keyword:'Logistics',note:'License, equipment training and physical requirements vary.'},
{title:'Office administration',skills:['Organization','Writing','Communication','Attention to detail'],topics:['Office software','Business communication','Data entry','Project coordination'],keyword:'Administrative Assistant',note:'Practice practical office tasks and document organization.'},
{title:'Customer support',skills:['Customer service','Communication','Problem solving','Writing'],topics:['Customer service','Conflict resolution','Professional writing','Computer skills'],keyword:'Customer Service',note:'Some jobs require shift work or specific knowledge.'},
{title:'Skilled trades',skills:['Hands-on work','Problem solving','Attention to detail'],topics:['Electrical fundamentals','Construction safety','HVAC basics','Blueprint reading'],keyword:'Maintenance',note:'Licenses, formal apprenticeships and safety training may be required.'},
{title:'Accounting & bookkeeping',skills:['Numbers','Organization','Attention to detail','Technology'],topics:['Bookkeeping','Financial literacy','Spreadsheets','Accounting fundamentals'],keyword:'Accounting',note:'Qualifications depend on the role; professional accounting may require credentials.'},
{title:'Healthcare support',skills:['Health & care','Communication','Attention to detail','Customer service'],topics:['Medical terminology','Health administration','Patient communication','Safety'],keyword:'Health Technician',note:'Many clinical roles require licenses, certification or supervised training.'},
{title:'Graphic design & media',skills:['Design','Technology','Writing','Attention to detail'],topics:['Design fundamentals','Digital imaging','Typography','Media editing'],keyword:'Graphic Design',note:'A portfolio of original work can help demonstrate your skills.'},
{title:'Project coordination',skills:['Leadership','Organization','Communication','Problem solving'],topics:['Project management','Team communication','Scheduling','Risk management'],keyword:'Project Management',note:'Build experience coordinating real tasks; certifications may be optional.'},
{title:'Education support',skills:['Teaching','Communication','Writing','Organization'],topics:['Instructional design','Learning strategies','Communication','Digital literacy'],keyword:'Education',note:'Education roles may involve specific licenses or background checks.'},
{title:'Data analysis',skills:['Numbers','Technology','Problem solving','Attention to detail'],topics:['Spreadsheets','Statistics','SQL','Data visualization'],keyword:'Data Analyst',note:'Practice with public datasets and present findings clearly.'}
];
const INTERVIEWS={
general:[['Tell me about yourself.','Connect your relevant experience, strengths and the role. Keep it focused and honest.'],['Why are you interested in this position?','Research the employer and connect one specific responsibility with your interests.'],['What is a strength you bring to a team?','Use a real example, describe your contribution and the result.'],['What would you like to learn next?','Name a realistic skill and how you plan to develop it.']],
entry:[['What experience has prepared you for this role?','Include volunteer work, projects, classes or other transferable skills.'],['How do you learn a new task?','Explain your process: ask questions, practice, check feedback and improve.'],['How would you handle a mistake at work?','Explain how you would acknowledge it, report it if needed, correct it and learn.']],
behavioral:[['Describe a time you solved a difficult problem.','Try STAR: situation, task, action and result. Explain your own role.'],['Tell me about a disagreement on a team.','Describe how you listened, communicated respectfully and found a solution.'],['Tell me about a time you managed competing priorities.','Show how you prioritized, communicated deadlines and followed through.']],
trades:[['How do you approach an unfamiliar task?','Explain safe preparation, asking qualified supervisors, and following instructions.'],['Describe a time you identified a safety concern.','Discuss how you stopped unsafe work and notified the appropriate person.'],['How do you check the quality of your work?','Give an example of using standards, inspection and feedback.']]
,ask:[['What does success look like in this role after 90 days?','Good questions show you care about doing the job well. Listen for clear expectations and training.'],['What training and support will I get when I start?','Asks about onboarding. Honest employers describe real training, not just "learn as you go".'],['What are the hours, schedule and pay period?','Confirm schedule, pay rate and how often you are paid before accepting. Get the offer in writing.'],['What are the next steps in your hiring process?','Closes the interview and tells you when to expect an answer. Never accept an offer that asks you to pay anything.']]
,fresh:[['Tell me about a gap in your work history.','Be brief and honest. Name what you did (training, caregiving, school, recovery, other work) and pivot to what you can do now.'],['What have you learned from a difficult period in your life?','Choose an example you are comfortable sharing. Focus on growth, responsibility and what changed.'],['Why should we hire you for this job now?','Connect your recent training, reliability and goals to the specific duties. Offer a concrete example.']]
};
const FRAUD_FLAGS=[
{id:'fee',text:'They ask me to pay for the job, training, equipment, a background check or a "starter kit".',level:'high'},
{id:'check',text:'They sent a check and want me to deposit it and send some money back or buy gift cards.',level:'high'},
{id:'crypto',text:'They want payment in gift cards, wire transfer or cryptocurrency.',level:'high'},
{id:'ids',text:'They want my Social Security number, bank details or ID photos before a real interview or written offer.',level:'high'},
{id:'unsolicited',text:'The offer came by surprise through a text, social media message or personal email.',level:'medium'},
{id:'chat',text:'The "interview" happens only in a chat app and they never speak by phone or video.',level:'medium'},
{id:'pay',text:'The pay is far above normal for easy work, or they promise guaranteed income.',level:'medium'},
{id:'rush',text:'They are pushing me to decide or send information right away.',level:'medium'},
{id:'domain',text:'The email uses a free address (such as a webmail account) or a web address that does not match the real employer.',level:'medium'},
{id:'ship',text:'The job involves receiving and forwarding packages or moving money for them.',level:'high'}
];
const REPORT_LINKS=[
{label:'Report to the FTC (ReportFraud.ftc.gov)',url:'https://reportfraud.ftc.gov/'},
{label:'Report internet crime to the FBI (IC3)',url:'https://www.ic3.gov/'},
{label:'FTC advice: job scams',url:'https://consumer.ftc.gov/articles/job-scams'}
];
// Owner: set this to the address that should receive "Report a problem" emails. While it is empty the email link is hidden.
const REPORT_EMAIL='Onebrotherhoodmovement@gmail.com';
if(typeof module!=='undefined')module.exports={PORTALS,SKILLS,PATHS,INTERVIEWS,FRAUD_FLAGS,REPORT_LINKS,REPORT_EMAIL};
