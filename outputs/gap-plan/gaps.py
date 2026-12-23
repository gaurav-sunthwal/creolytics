import json
g = [
("G1","Where 23,756 creators come from","Official APIs only return creators who connect, plus Business Discovery for public business and creator accounts, with hourly limits. The plan never names the source or its cost.","Choose: creator sign-up drive, licensed provider, or both. Price the provider before Phase 1."),
("G2","Test creators are live for every client","15 invented creators have been visible to all clients since 20 Dec. That breaks the plan's first rule: never invent a number.","Remove them before any client demo or data import."),
("G3","The 25 Dec deadline","The founder's P0/P1 list is due 25 Dec 2026. This plan is months of work.","Phase 0 only before 25 Dec; agree the rest as a dated roadmap."),
("G4","Meta app review gates most of the plan","Audience data, connected insights and live sign-in all need approved Instagram permissions. YouTube scoring is waiting on approval too.","Submit app review now; it runs in parallel with Phase 0."),
("G5","India's data protection law (DPDP Act 2023)","Storing creator contacts and audience data needs a consent notice, a grievance contact and deletion on request. The plan says consent but not the law.","Add a privacy notice, consent log and grievance contact to Phase 1."),
("G6","Two score models and two tier scales","Today's score weights and follower bands differ from the PDF's. Swapping silently would change every creator's number.","Run both scores side by side for 2 weeks, then switch with a note to clients."),
("G7","API refresh cost at 1 lakh creators","Refreshing every 14 days is about 7,000 calls a day before campaigns and look-ups.","Budget calls per day; refresh only creators someone looks at."),
("G8","WhatsApp and payment partner lead times","WhatsApp needs business verification and approved templates; milestone payments need a partner such as Razorpay Route and KYC.","Start both applications early; they take weeks."),
]
json.dump([dict(zip(["id","gap","why","action"],x)) for x in g], open("gaps.json","w"), indent=0)
