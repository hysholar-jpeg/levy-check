# Yoruba review

Every user-facing string in the app, English beside the Yoruba draft. The Yoruba was drafted by the build agent (an AI) and **has not been checked by a Yoruba speaker yet**.

How to review: read each Yoruba line. If it is wrong or unnatural, write the better version in the last column. Send the file back and the agent will copy your fixes into `lib/i18n/yo.json`. Words in `{curly brackets}` are filled in by the app: keep them exactly as they are. Names of offices, rules and sources may stay in English. Questions about specific words are in `docs/LOG.md`, "Yoruba strings to review".

335 strings. Start with the ones marked **NEW** (the two-question check, Send report, voice input, the report confirmation page and the new home page, added on 18 and 19 Dec), then the result screen (keys starting `headline.`, `status.`, `result.`, `flag.`, `note.`) and the complaint message (`complaint.`), because users act on those.

| Key | English | Yoruba draft | Your fix |
|---|---|---|---|
| `about.data_cases` **NEW** | My Cases stays only on your phone. | Àwọn Ẹ̀sùn Mi wà lórí fóònù rẹ nìkan. | |
| `about.data_server` **NEW** | If you tap Send report, the report is emailed for you, without your name or phone number. It goes to the office we show, or to the Levy Check reports desk, which passes it on. The desk sees every report. Nothing is kept on our server. There are no accounts. | Tí o bá tẹ “Fi ẹ̀sùn ránṣẹ́”, a ó fi ẹ̀sùn náà ránṣẹ́ fún ọ ní ímeèlì, láìsí orúkọ rẹ tàbí nọ́ńbà fóònù rẹ. Ó máa lọ sí ọ́fíìsì tí a fi hàn ọ́, tàbí sí àwọn òṣìṣẹ́ ẹ̀sùn Levy Check, tí wọn yóò fi í ránṣẹ́ sí ọ́fíìsì náà. Àwọn òṣìṣẹ́ ẹ̀sùn máa ń rí gbogbo ẹ̀sùn. A kò tọ́jú nǹkankan sórí sáfà wa. Kò sí àkáǹtì. | |
| `cases.local` **NEW** | Your cases are stored only on this phone. If you tap Send report, the report is emailed for you, without your name or phone number. It goes to the office we show, or to the Levy Check reports desk, which passes it on. The desk sees every report. Nothing is kept on our server. There are no accounts. | Orí fóònù yìí nìkan ni a tọ́jú àwọn ẹ̀sùn rẹ sí. Tí o bá tẹ “Fi ẹ̀sùn ránṣẹ́”, a ó fi ẹ̀sùn náà ránṣẹ́ fún ọ ní ímeèlì, láìsí orúkọ rẹ tàbí nọ́ńbà fóònù rẹ. Ó máa lọ sí ọ́fíìsì tí a fi hàn ọ́, tàbí sí àwọn òṣìṣẹ́ ẹ̀sùn Levy Check, tí wọn yóò fi í ránṣẹ́ sí ọ́fíìsì náà. Àwọn òṣìṣẹ́ ẹ̀sùn máa ń rí gbogbo ẹ̀sùn. A kò tọ́jú nǹkankan sórí sáfà wa. Kò sí àkáǹtì. | |
| `cases.ref` **NEW** | Reference number: {ref} | Nọ́ńbà ìtọ́kasí: {ref} | |
| `complaint.anonymous` **NEW** | Sent anonymously through Levy Check. Levy Check does not collect the sender's name or phone number. | A fi ránṣẹ́ láìdárúkọ nípasẹ̀ Levy Check. Levy Check kò gba orúkọ tàbí nọ́ńbà fóònù ẹni tó fi ránṣẹ́. | |
| `complaint.sample_note` **NEW** | Note: the amounts in the list we checked are sample figures, not the official schedule. | Àkíyèsí: àwọn iye owó inú àkọsílẹ̀ tí a ṣàyẹ̀wò jẹ́ àpẹẹrẹ, kì í ṣe àkọsílẹ̀ ìjọba. | |
| `home.cases` **NEW** | My Cases | Àwọn Ẹ̀sùn Mi | |
| `home.check_hint` **NEW** | 2 quick questions | Ìbéèrè kúkúrú méjì | |
| `home.how_1` **NEW** | Tell us what you were asked to pay. | Sọ fún wa ohun tí wọ́n ní kí o san. | |
| `home.how_2` **NEW** | See if it is approved, and the rule behind it. | Wo bóyá a fọwọ́ sí i, àti ìlànà tó wà fún un. | |
| `home.how_3` **NEW** | Pay the right way, or send a report. | San án lọ́nà tó tọ́, tàbí fi ẹ̀sùn ránṣẹ́. | |
| `home.how_title` **NEW** | How it works | Bí ó ṣe ń ṣiṣẹ́ | |
| `home.intro` **NEW** | Check if a levy is on the approved list, how to pay it, and where to report it. | Ṣàyẹ̀wò bóyá owó-orí kan wà nínú àkọsílẹ̀ tí a fọwọ́ sí, bí o ṣe lè san án, àti ibi tí o ti lè fi ẹ̀sùn rẹ̀ sílẹ̀. | |
| `home.safety_text` **NEW** | Do not argue with collectors. Ask for a receipt, keep the ticket, and report afterwards. | Má ṣe bá àwọn agbowó jiyàn. Béèrè fún rìsíìtì, tọ́jú tíkẹ́ẹ̀tì náà, kí o sì fi ẹ̀sùn sílẹ̀ lẹ́yìn náà. | |
| `home.safety_title` **NEW** | Stay safe | Wà láìléwu | |
| `home.scan` **NEW** | Photo, message or voice | Fọ́tò, ọ̀rọ̀ tàbí ohùn | |
| `home.scan_hint` **NEW** | Show us a ticket, sticker or message | Fi tíkẹ́ẹ̀tì, sítíkà tàbí ọ̀rọ̀ hàn wá | |
| `home.trust_lang` **NEW** | English and Yorùbá | Gẹ̀ẹ́sì àti Yorùbá | |
| `home.trust_offline` **NEW** | Checks work without internet | Àyẹ̀wò ń ṣiṣẹ́ láìsí íntánẹ́ẹ̀tì | |
| `home.trust_private` **NEW** | No sign-in. No name needed. | Kò sí wíwọlé. A kò nílò orúkọ rẹ. | |
| `home.trust_rules` **NEW** | Rules decide, not AI | Ìlànà ló ń pinnu, kì í ṣe AI | |
| `home.trust_title` **NEW** | Good to know | Ó dára láti mọ̀ | |
| `pick.for_kind` **NEW** | For: {kind} | Fún: {kind} | |
| `pick.list_frequency` **NEW** | Our list says this is paid {frequency}. | Àkọsílẹ̀ wa sọ pé à ń san owó yìí {frequency}. | |
| `pick.q_amount` **NEW** | How much did they ask for? | Èló ni wọ́n ní kí o san? | |
| `pick.unknown_amount` **NEW** | I don't know the amount | N kò mọ iye owó náà | |
| `report.check_another` **NEW** | Check another demand | Ṣe àyẹ̀wò ìbéèrè owó mìíràn | |
| `report.gmail` **NEW** | Open in Gmail | Ṣí i nínú Gmail | |
| `report.loading` **NEW** | Loading… | Jọ̀wọ́ dúró díẹ̀… | |
| `report.other_ways` **NEW** | Other ways to report | Àwọn ọ̀nà mìíràn láti fi ẹ̀sùn sílẹ̀ | |
| `report.preview_ref` **NEW** | We add a reference number when you send it. | A ó fi nọ́ńbà ìtọ́kasí kún un nígbà tí o bá fi ránṣẹ́. | |
| `report.preview_title` **NEW** | This is the message we will send | Ọ̀rọ̀ tí a ó fi ránṣẹ́ nìyí | |
| `report.preview_yo_title` **NEW** | What this message says, in Yoruba | Ohun tí ọ̀rọ̀ yìí sọ, ní èdè Yorùbá | |
| `report.send` **NEW** | Send report | Fi ẹ̀sùn ránṣẹ́ | |
| `report.send_busy` **NEW** | Too many reports from this phone. Please wait a few minutes and try again. | Ẹ̀sùn ti pọ̀ jù láti orí fóònù yìí. Jọ̀wọ́ dúró ìṣẹ́jú díẹ̀ kí o tún gbìyànjú. | |
| `report.send_busy_all` **NEW** | Many reports are being sent right now. Please try again later. | Ẹ̀sùn púpọ̀ ni à ń fi ránṣẹ́ báyìí. Jọ̀wọ́ gbìyànjú lẹ́ẹ̀kan sí i ní àsìkò míì. | |
| `report.send_failed` **NEW** | We could not send your report. Please try again. | A kò lè fi ẹ̀sùn rẹ ránṣẹ́. Jọ̀wọ́ tún gbìyànjú. | |
| `report.send_intro` **NEW** | We will send this report for you. Your name and phone number are not included. | A ó fi ẹ̀sùn yìí ránṣẹ́ fún ọ. A kò ní fi orúkọ rẹ tàbí nọ́ńbà fóònù rẹ sí i. | |
| `report.send_offline` **NEW** | Sending needs internet. | O nílò íntánẹ́ẹ̀tì láti fi ránṣẹ́. | |
| `report.sending` **NEW** | Sending… | A ń fi ránṣẹ́… | |
| `report.sent_inbox` **NEW** | It went to the Levy Check reports desk. They will pass it to {office}. | Ó ti dé ọ̀dọ̀ àwọn òṣìṣẹ́ ẹ̀sùn Levy Check. Wọn yóò fi í ránṣẹ́ sí {office}. | |
| `report.sent_office` **NEW** | It went to {office}. | Ó ti dé ọ̀dọ̀ {office}. | |
| `report.sent_title` **NEW** | Your report has been sent. | A ti fi ẹ̀sùn rẹ ránṣẹ́. | |
| `report.yo_only_help` **NEW** | This Yoruba text is only to help you read the message. Only the English message is sent. | Ọ̀rọ̀ Yorùbá yìí wà láti ràn ọ́ lọ́wọ́ láti ka ìfiránṣẹ́ náà nìkan. Ọ̀rọ̀ Gẹ̀ẹ́sì nìkan ni a ó fi ránṣẹ́. | |
| `scan.voice_denied` **NEW** | The microphone is blocked. Allow the microphone for this site in your browser, or type instead. | A ti dí gbohùngbohùn. Gba gbohùngbohùn láàyè fún ojú-òpó yìí nínú aṣàwákiri rẹ, tàbí kọ ọ́ dípò. | |
| `scan.voice_failed` **NEW** | Voice did not work. Please type instead. | Ohùn kò ṣiṣẹ́. Jọ̀wọ́ kọ ọ́ dípò. | |
| `scan.voice_hint` **NEW** | Speak in English. Check the words in the box before you tap Read my message. | Sọ̀rọ̀ ní èdè Gẹ̀ẹ́sì. Ṣàyẹ̀wò àwọn ọ̀rọ̀ inú àpótí náà kí o tó tẹ Ka ọ̀rọ̀ mi. | |
| `scan.voice_listening` **NEW** | Listening. Speak in English. | À ń gbọ́. Sọ̀rọ̀ ní èdè Gẹ̀ẹ́sì. | |
| `scan.voice_no_speech` **NEW** | We did not hear anything. Tap the microphone button and try again. | A kò gbọ́ nǹkankan. Tẹ bọ́tìnì gbohùngbohùn kí o tún gbìyànjú. | |
| `scan.voice_privacy` **NEW** | Your phone's browser turns your voice into words and may send the sound to its maker (Chrome sends it to Google). We never receive or keep the sound. | Ẹ̀rọ aṣàwákiri fóònù rẹ ló ń sọ ohùn rẹ di ọ̀rọ̀, ó sì lè fi ohùn náà ránṣẹ́ sí olùṣe é (Chrome máa ń fi ránṣẹ́ sí Google). A kò ní gba ohùn náà, a kò sì ní tọ́jú rẹ̀. | |
| `scan.voice_start` **NEW** | Speak instead of typing | Sọ̀rọ̀ dípò kíkọ | |
| `scan.voice_stop` **NEW** | Stop | Dáwọ́ dúró | |
| `sent.calm` **NEW** | Do not argue with anyone. Keep your ticket or receipt. | Má ṣe bá ẹnikẹ́ni jiyàn. Tọ́jú tíkẹ́ẹ̀tì tàbí rìsíìtì rẹ. | |
| `sent.home` **NEW** | Home | Ojú-ìwé àkọ́kọ́ | |
| `sent.label_amount` **NEW** | Amount | Iye owó | |
| `sent.label_answer` **NEW** | Our answer | Ìdáhùn wa | |
| `sent.label_demand` **NEW** | Demand | Ìbéèrè owó | |
| `sent.label_sent` **NEW** | Sent on | Ọjọ́ tí a fi ránṣẹ́ | |
| `sent.next_title` **NEW** | What happens next | Ohun tí yóò ṣẹlẹ̀ tókàn | |
| `sent.no_promise` **NEW** | We cannot promise a reply. Your name and phone number were not sent. | A kò lè ṣèlérí pé wọn yóò dáhùn. A kò fi orúkọ rẹ tàbí nọ́ńbà fóònù rẹ ránṣẹ́. | |
| `sent.none` **NEW** | No report has been sent yet. | A kò tíì fi ẹ̀sùn kankan ránṣẹ́. | |
| `sent.ref_keep` **NEW** | Keep this number. Say it if you follow up. | Tọ́jú nọ́ńbà yìí. Sọ ọ́ tí o bá ń tẹ̀lé ẹ̀sùn náà. | |
| `sent.ref_title` **NEW** | Your reference number | Nọ́ńbà ìtọ́kasí rẹ | |
| `sent.step_check` **NEW** | On {date}, check My Cases. If nothing has changed, use Escalate there. | Ní {date}, wo Àwọn Ẹ̀sùn Mi. Tí nǹkan kò bá yí padà, tẹ “Gbé e lọ sókè” níbẹ̀. | |
| `sent.step_desk_passes` **NEW** | They pass it to {office}. | Wọn yóò fi í ránṣẹ́ sí {office}. | |
| `sent.step_desk_reads` **NEW** | The reports desk reads your report. | Àwọn òṣìṣẹ́ ẹ̀sùn yóò ka ẹ̀sùn rẹ. | |
| `sent.step_office_reads` **NEW** | {office} reads your report. | {office} yóò ka ẹ̀sùn rẹ. | |
| `sent.what_title` **NEW** | What you reported | Ohun tí o fi ẹ̀sùn rẹ̀ sílẹ̀ | |
| `sent.where_title` **NEW** | Where it went | Ibi tí ó lọ | |
| `flag.collector_not_authorised` | This collector type is not listed for this levy. | Irú agbowó yìí kò sí lára àwọn tí a kọ sílẹ̀ fún owó yìí. | |
| `flag.collector_unclear` | Ask for the written demand notice. It should say who issued it. | Béèrè ìwé ìbéèrè owó. Ó yẹ kí ó sọ ẹni tí ó fi ránṣẹ́. | |
| `flag.no_receipt` | Ask for an official receipt. | Béèrè rìsíìtì ti ìjọba. | |
| `headline.AMOUNT_DIFFERS` | This levy exists, but the amount you were asked for is different. | Owó yìí wà, ṣùgbọ́n iye tí wọ́n ní kí o san yàtọ̀. | |
| `headline.APPROVED` | This levy is on the approved list. | Owó yìí wà nínú àkọsílẹ̀ tí a fọwọ́ sí. | |
| `headline.APPROVED_RATE_UNKNOWN` | This levy is approved. We do not have the official amount yet. | A fọwọ́ sí owó yìí. A kò tíì ní iye owó ti ìjọba. | |
| `headline.NOT_ON_LIST` | We cannot find this on the approved list. | A kò rí èyí nínú àkọsílẹ̀ tí a fọwọ́ sí. | |
| `headline.NOT_ON_LIST_2` | That does not prove it is illegal. Ask for the official demand notice and a receipt. | Èyí kò fi hàn pé ó lòdì sí òfin. Béèrè ìwé ìbéèrè owó ti ìjọba àti rìsíìtì. | |
| `headline.PROHIBITED` | This kind of collection is not allowed. | A kò fàyè gba irú owó gbígbà yìí. | |
| `headline.UNSURE` | We cannot tell yet. | A kò tíì lè sọ. | |
| `note.ask_rate` | Ask the collector to show you the rate. Our list shows {amount} {frequency}. | Ní kí agbowó fi iye owó hàn ọ́. Àkọsílẹ̀ wa fi {amount} {frequency} hàn. | |
| `note.frequency_differs` | Our list says this is paid {register_frequency}. You were asked to pay {demand_frequency}. | Àkọsílẹ̀ wa sọ pé à ń san owó yìí {register_frequency}. Wọ́n ní kí o san án {demand_frequency}. | |
| `question.amount` | What amount were you asked for? | Èló ni wọ́n ní kí o san? | |
| `question.how_often` | How often were you asked to pay? | Ìgbà mélòó ni wọ́n ní kí o máa san án? | |
| `question.receipt` | Did you get a receipt? | Ṣé wọ́n fún ọ ní rìsíìtì? | |
| `question.retake_photo` | Retake the photo | Ya fọ́tò náà lẹ́ẹ̀kan sí i | |
| `question.what_for` | What were you asked to pay for? | Kí ni wọ́n ní kí o sanwó fún? | |
| `question.who_asked` | Who asked you to pay? | Ta ni ó ní kí o sanwó? | |
| `result.answer_again` | Answer the questions | Dáhùn àwọn ìbéèrè | |
| `result.check_another` | Check another demand | Ṣàyẹ̀wò ìbéèrè owó mìíràn | |
| `result.date_unknown` | date not known | a kò mọ ọjọ́ | |
| `result.disclaimer` | Levy Check is an independent guide. It is not legal advice and it is not part of the government or KW-IRS. It compares your demand with the list we have loaded (version {version}, {date}). If something is not on our list, that does not prove it is illegal. | Levy Check jẹ́ ìtọ́sọ́nà olómìnira. Kì í ṣe ìmọ̀ràn òfin, kì í sì í ṣe apá kan ìjọba tàbí KW-IRS. Ó ń fi ìbéèrè owó rẹ wé àkọsílẹ̀ tí a ti gbé sí i (ẹ̀dà {version}, {date}). Tí nǹkan kan kò bá sí nínú àkọsílẹ̀ wa, èyí kò fi hàn pé ó lòdì sí òfin. | |
| `result.good_to_know` | Good to know | Ó dára láti mọ̀ | |
| `result.how_to_pay` | How to pay | Bí o ṣe lè sanwó | |
| `result.list_amount` | Amount on our list: {amount} {frequency} | Iye owó nínú àkọsílẹ̀ wa: {amount} {frequency} | |
| `result.list_amount_unknown` | Amount on our list: not known yet | Iye owó nínú àkọsílẹ̀ wa: a kò tíì mọ̀ | |
| `result.none_text` | Answer a few short questions first. | Kọ́kọ́ dáhùn àwọn ìbéèrè kúkúrú díẹ̀. | |
| `result.none_title` | There is nothing to show yet. | Kò sí nǹkan láti fi hàn báyìí. | |
| `result.register` | Register version {version}, checked {date} | Ẹ̀dà àkọsílẹ̀ {version}, a ṣàyẹ̀wò rẹ̀ ní {date} | |
| `result.report` | Report this | Ròyìn èyí | |
| `result.rule_id` | Rule {id} | Ìlànà {id} | |
| `result.sample` | SAMPLE | ÀPẸẸRẸ | |
| `result.sample_title` | Sample amount: a placeholder until the official list is loaded. | Iye owó àpẹẹrẹ ni: kì í ṣe iye gidi títí a ó fi gbé àkọsílẹ̀ ìjọba sí i. | |
| `result.source` | Source | Orísun | |
| `result.source_date` | Source date: {date} | Ọjọ́ orísun: {date} | |
| `result.source_date_none` | Source date: not given | Ọjọ́ orísun: a kò rí i | |
| `result.sources_checked` | We checked the list from these sources: | A ṣàyẹ̀wò àkọsílẹ̀ láti inú àwọn orísun wọ̀nyí: | |
| `result.start` | Check a demand | Ṣàyẹ̀wò ìbéèrè owó | |
| `result.todo` | What to do now | Ohun tí o lè ṣe báyìí | |
| `result.try_scan` | Try the photo or text again | Gbìyànjú fọ́tò tàbí ọ̀rọ̀ lẹ́ẹ̀kan sí i | |
| `result.unsure_intro` | Please tell us: | Jọ̀wọ́ sọ fún wa: | |
| `result.why` | Why | Ìdí | |
| `status.AMOUNT_DIFFERS` | Different amount | Iye owó yàtọ̀ | |
| `status.APPROVED` | On the approved list | Ó wà nínú àkọsílẹ̀ | |
| `status.APPROVED_RATE_UNKNOWN` | Approved, amount not known | A fọwọ́ sí i, a kò mọ iye owó | |
| `status.NOT_ON_LIST` | Not on our list | Kò sí nínú àkọsílẹ̀ wa | |
| `status.PROHIBITED` | Not allowed | A kò fàyè gbà á | |
| `status.UNSURE` | Not sure yet | Kò tíì dá wa lójú | |
| `complaint.collector.kwirs_official` | a KW-IRS or state revenue officer | òṣìṣẹ́ KW-IRS tàbí òṣìṣẹ́ owó-wiwọlé ìpínlẹ̀ | |
| `complaint.collector.lg_official` | a Local Government revenue officer | òṣìṣẹ́ owó-wiwọlé Ìjọba Ìbílẹ̀ | |
| `complaint.collector.uniformed_checkpoint` | people at a checkpoint or roadblock | àwọn tó wà ní ibùdó àyẹ̀wò tàbí ìdènà ọ̀nà | |
| `complaint.collector.union_association` | union, association, park or market leaders | àwọn olórí ẹgbẹ́, àjọ, ibùdókọ̀ tàbí ọjà | |
| `complaint.collector.unknown_individual` | someone I did not know, with no ID | ẹnì kan tí n kò mọ̀, tí kò ní káàdì ìdánimọ̀ | |
| `complaint.details` | Details: | Àlàyé: | |
| `complaint.escalation.first` | On {date} I wrote to {authority} about the demand below. I have not received an answer that resolves it. | Ní ọjọ́ {date}, mo kọ̀wé sí {authority} nípa ìbéèrè owó tó wà nísàlẹ̀ yìí. N kò tíì rí èsì tó yanjú rẹ̀. | |
| `complaint.escalation.first_same` | On {date} I wrote to your office about the demand below. I have not received an answer that resolves it. | Ní ọjọ́ {date}, mo kọ̀wé sí ọ́fíìsì yín nípa ìbéèrè owó tó wà nísàlẹ̀ yìí. N kò tíì rí èsì tó yanjú rẹ̀. | |
| `complaint.escalation.requests` | Please (1) look into this demand, (2) tell me whether it is authorised and the correct rate, and (3) tell me what action will be taken if it is not authorised. | Ẹ jọ̀wọ́ (1) ẹ ṣàyẹ̀wò ìbéèrè owó yìí, (2) ẹ sọ bóyá a fọwọ́ sí i àti iye owó tó tọ́, àti (3) ẹ sọ ìgbésẹ̀ tí ẹ máa gbé bí a kò bá fọwọ́ sí i. | |
| `complaint.escalation.subject` | Follow-up on a levy complaint: {demand} | Àtẹ̀lé ẹ̀sùn nípa ìbéèrè owó: {demand} | |
| `complaint.fact_amount` | Amount: N{amount} | Iye owó: N{amount} | |
| `complaint.fact_amount_freq` | Amount: N{amount} ({frequency}) | Iye owó: N{amount} ({frequency}) | |
| `complaint.fact_collector` | Asked by: {collector} | Ẹni tó béèrè: {collector} | |
| `complaint.fact_date` | When: {date} | Ọjọ́: {date} | |
| `complaint.fact_place` | Where: {place} | Ibi: {place} | |
| `complaint.fact_what` | Asked to pay for: "{demand}" | Ohun tí wọ́n béèrè: "{demand}" | |
| `complaint.finding.amount_differs` | The list we checked (version {version}) shows "{rule}" as approved, but the amount I was asked for is different. | Àkọsílẹ̀ tí a yẹ̀wò (ẹ̀dà {version}) fi hàn pé a fọwọ́ sí "{rule}", ṣùgbọ́n iye owó tí wọ́n béèrè lọ́wọ́ mi yàtọ̀. | |
| `complaint.finding.approved` | The list we checked (version {version}) shows "{rule}" as approved. | Àkọsílẹ̀ tí a yẹ̀wò (ẹ̀dà {version}) fi hàn pé a fọwọ́ sí "{rule}". | |
| `complaint.finding.not_on_list` | I could not find this demand on the list we checked (version {version}). | N kò rí ìbéèrè owó yìí nínú àkọsílẹ̀ tí a yẹ̀wò (ẹ̀dà {version}). | |
| `complaint.finding.prohibited` | The list we checked (version {version}) says this kind of collection is not allowed: "{rule}". | Àkọsílẹ̀ tí a yẹ̀wò (ẹ̀dà {version}) sọ pé a kò gbà kí wọ́n gba irú owó yìí: "{rule}". | |
| `complaint.finding.unsure` | I could not yet match this demand to the list we checked (version {version}). | N kò tíì rí ìbéèrè owó yìí nínú àkọsílẹ̀ tí a yẹ̀wò (ẹ̀dà {version}). | |
| `complaint.freq.once` | one time | lẹ́ẹ̀kan ṣoṣo | |
| `complaint.freq.per_day` | per day | lójoojúmọ́ | |
| `complaint.freq.per_month` | per month | lóṣooṣù | |
| `complaint.freq.per_week` | per week | lọ́sọ̀ọ̀sẹ̀ | |
| `complaint.freq.per_year` | per year | lọ́dọọdún | |
| `complaint.generic_demand` | a payment demand | ìbéèrè owó kan | |
| `complaint.greeting` | Good day. | Ẹ kú iṣẹ́. | |
| `complaint.i_am` | I am a {trade}. | {trade} ni mí. | |
| `complaint.intro` | Please help me confirm a payment demand. | Ẹ jọ̀wọ́, ẹ bá mi fìdí ìbéèrè owó kan múlẹ̀. | |
| `complaint.lga_only` | {lga} Local Government Area | Ìjọba Ìbílẹ̀ {lga} | |
| `complaint.photo` | I can provide a photo of the ticket. | Mo lè fi àwòrán tíkẹ́ẹ̀tì náà ránṣẹ́. | |
| `complaint.place.checkpoint` | a checkpoint or roadblock | ibùdó àyẹ̀wò tàbí ìdènà ọ̀nà | |
| `complaint.place.home` | my home | ilé mi | |
| `complaint.place.market` | a market | ọjà | |
| `complaint.place.motor_park` | a motor park | ibùdókọ̀ | |
| `complaint.place.road_junction` | a road junction | oríta ọ̀nà | |
| `complaint.place.shop_premises` | my shop | ṣọ́ọ̀bù mi | |
| `complaint.place_in_lga` | {place}, {lga} Local Government Area | {place}, Ìjọba Ìbílẹ̀ {lga} | |
| `complaint.receipt.no` | Receipt given: no | Rìsíìtì: wọn kò fún mi | |
| `complaint.receipt.not_sure` | Receipt given: not sure | Rìsíìtì: n kò dájú | |
| `complaint.receipt.yes` | Receipt given: yes | Rìsíìtì: wọ́n fún mi | |
| `complaint.requests` | Please (1) confirm whether this demand is authorised, (2) tell me the correct rate and where to pay, and (3) tell me what action will be taken if it is not authorised. | Ẹ jọ̀wọ́ (1) ẹ sọ bóyá a fọwọ́ sí ìbéèrè owó yìí, (2) ẹ sọ iye owó tó tọ́ àti ibi tí mo ti lè san án, àti (3) ẹ sọ ìgbésẹ̀ tí ẹ máa gbé bí a kò bá fọwọ́ sí i. | |
| `complaint.source` | Source: {source}. | Orísun: {source}. | |
| `complaint.subject` | Request to confirm a levy demand: {demand} | Ìmúdájú ìbéèrè owó: {demand} | |
| `complaint.thanks` | Thank you. | Ẹ ṣeun. | |
| `complaint.to` | To: {authority} | Sí: {authority} | |
| `complaint.trade.bus_taxi` | bus or taxi driver | awakọ̀ bọ́ọ̀sì tàbí tasí | |
| `complaint.trade.butcher` | butcher or slab user | alápatà tàbí ẹni tó ń lo ibi pípa ẹran | |
| `complaint.trade.landlord` | landlord or home owner | onílé | |
| `complaint.trade.market_trader` | market trader | oníṣòwò ọjà | |
| `complaint.trade.rider` | keke or okada rider | awakọ̀ kẹ̀kẹ́ tàbí ọ̀kadà | |
| `complaint.trade.shop_owner` | shop owner | ẹni tó ní ṣọ́ọ̀bù | |
| `about.data_photo` | Photos are made smaller on your phone, sent only to be read, and never stored. | A máa ń sọ fọ́tò di kékeré lórí fóònù rẹ, a fi ránṣẹ́ kí a lè kà á nìkan, a kò sì ní tọ́jú rẹ̀. | |
| `about.data_title` | What data we keep | Ìwífún tí a ń tọ́jú | |
| `about.email_soon` | Email address coming soon. | Àdírẹ́sì ímeèlì ń bọ̀ láìpẹ́. | |
| `about.error_email` | Email us | Fi ímeèlì ránṣẹ́ sí wa | |
| `about.error_text` | If something in our list is wrong, please tell us. Do not include anyone's name or phone number. | Tí nǹkan kan nínú àkójọ wa kò bá tọ̀nà, jọ̀wọ́ sọ fún wa. Má ṣe fi orúkọ tàbí nọ́ńbà fóònù ẹnikẹ́ni kún un. | |
| `about.error_title` | Report an error in our list | Sọ fún wa nípa àṣìṣe nínú àkójọ wa | |
| `about.how_ai` | AI only reads photos or messages and drafts messages. AI never decides if a levy is allowed. | AI máa ń ka fọ́tò tàbí ọ̀rọ̀ nìkan, ó sì ń kọ àkọsílẹ̀ ọ̀rọ̀. AI kì í pinnu bóyá owó-orí kan bófin mu. | |
| `about.how_rules` | Fixed rules in the app compare your answers with our list. The same answers always give the same result. | Àwọn òfin tí kò yí padà nínú áàpù ń fi ìdáhùn rẹ wé àkójọ wa. Ìdáhùn kan náà máa ń fún ọ ní èsì kan náà nígbà gbogbo. | |
| `about.how_title` | How an answer is decided | Bí a ṣe ń pinnu ìdáhùn | |
| `about.is_not_text` | It is not legal advice. It is not part of the government or KW-IRS. | Kì í ṣe ìmọ̀ràn òfin. Kì í ṣe apá kan ìjọba tàbí KW-IRS. | |
| `about.is_not_title` | What Levy Check is not | Ohun tí Levy Check kì í ṣe | |
| `about.is_text` | Levy Check is an independent guide. It helps you see if a levy you were asked to pay is on the approved list, how to pay it properly, or where to report it. | Levy Check jẹ́ ìtọ́sọ́nà olómìnira. Ó ń ràn ọ́ lọ́wọ́ láti mọ̀ bóyá owó-orí tí wọ́n ní kí o san wà nínú àkójọ tí a fọwọ́ sí, bí o ṣe lè san án dáadáa, tàbí ibi tí o ti lè fi ẹjọ́ sùn. | |
| `about.is_title` | What Levy Check is | Ohun tí Levy Check jẹ́ | |
| `about.link` | About Levy Check | Nípa Levy Check | |
| `about.list_title` | Our list | Àkójọ wa | |
| `about.source_date` | Date: {date} | Ọjọ́: {date} | |
| `about.source_no_date` | Date not given | A kò fún wa ní ọjọ́ | |
| `about.sources_title` | Sources | Orísun | |
| `about.title` | About Levy Check | Nípa Levy Check | |
| `about.version` | Version {version}, last checked {date}. | Ẹ̀dà {version}, a ṣàyẹ̀wò rẹ̀ kẹ́yìn ní {date}. | |
| `app.name` | Levy Check | Levy Check | |
| `app.tagline` | Know before you pay. | Mọ̀ kí o tó sanwó. | |
| `banner.sample_label` | Sample data | Àpẹẹrẹ ìsọfúnni | |
| `banner.sample_text` | Amounts are placeholders until the official list is loaded. | Àwọn iye owó tí a fi hàn jẹ́ àpẹẹrẹ lásán títí a ó fi gbé àkọsílẹ̀ ìjọba sí i. | |
| `cases.delete` | Delete | Pa á rẹ́ | |
| `cases.delete_confirm` | Delete this case from this phone? | Ṣé kí a pa ẹ̀sùn yìí rẹ́ kúrò lórí fóònù yìí? | |
| `cases.delete_no` | Keep it | Fi sílẹ̀ | |
| `cases.delete_yes` | Yes, delete | Bẹ́ẹ̀ ni, pa á rẹ́ | |
| `cases.empty` | No saved cases yet. | Kò sí ẹ̀sùn tí a ti fi pamọ́ síbẹ̀. | |
| `cases.escalate` | Escalate | Gbé e lọ sókè | |
| `cases.escalated_on` | Escalation drafted on {date} | A kọ ẹ̀sùn ìgbésókè ní {date} | |
| `cases.escalation_title` | Message to the Office of the Tax Ombud | Ọ̀rọ̀ sí Ọ́fíìsì Tax Ombud | |
| `cases.follow_up` | Follow up on | Ọjọ́ láti tẹ̀lé e | |
| `cases.hide` | Hide messages | Fi àwọn ọ̀rọ̀ pamọ́ | |
| `cases.saved_on` | Saved on {date} | A fi pamọ́ ní {date} | |
| `cases.start` | Check a demand | Ṣe àyẹ̀wò ìbéèrè owó | |
| `cases.title` | My Cases | Àwọn Ẹ̀sùn Mi | |
| `cases.unnamed` | A payment demand | Ìbéèrè owó kan | |
| `cases.view` | Show messages | Fi àwọn ọ̀rọ̀ hàn | |
| `collector.kwirs_official` | KW-IRS or state revenue officer | Òṣìṣẹ́ KW-IRS tàbí òṣìṣẹ́ owó-wiwọlé ìpínlẹ̀ | |
| `collector.lg_official` | Local government revenue officer | Òṣìṣẹ́ owó-wiwọlé Ìjọba Ìbílẹ̀ | |
| `collector.not_sure` | Not sure | Kò dá mi lójú | |
| `collector.uniformed_checkpoint` | People at a checkpoint or roadblock | Àwọn ènìyàn ní ibùdó àyẹ̀wò tàbí ìdènà ọ̀nà | |
| `collector.union_association` | Union, association or park or market leaders | Ẹgbẹ́, àjọ, tàbí àwọn olórí ibùdókọ̀ tàbí ọjà | |
| `collector.unknown_individual` | Someone I do not know, with no ID | Ẹnì kan tí n kò mọ̀, tí kò ní káàdì ìdánimọ̀ | |
| `freq.once` | Once | Ẹ̀ẹ̀kan | |
| `freq.per_day` | Per day | Lójoojúmọ́ | |
| `freq.per_month` | Per month | Lóṣooṣù | |
| `freq.per_week` | Per week | Lọ́sọ̀ọ̀sẹ̀ | |
| `freq.per_year` | Per year | Lọ́dọọdún | |
| `freq.unknown` | Not sure | Kò dá mi lójú | |
| `freq_text.once` | one time | lẹ́ẹ̀kan | |
| `freq_text.per_day` | per day | lójoojúmọ́ | |
| `freq_text.per_month` | per month | lóṣooṣù | |
| `freq_text.per_week` | per week | lọ́sọ̀ọ̀sẹ̀ | |
| `freq_text.per_year` | per year | lọ́dọọdún | |
| `freq_text.unknown` | (how often is not known) | (a kò mọ ìgbà mélòó) | |
| `home.check` | Check a demand | Ṣàyẹ̀wò ìbéèrè owó | |
| `kind.association_pit` | Income tax collected through a union or association | Owó-orí tí ẹgbẹ́ tàbí àjọ ń gbà | |
| `kind.checkpoint_levy` | Money at a checkpoint or roadblock | Owó ní ibùdó àyẹ̀wò tàbí ìdènà ọ̀nà | |
| `kind.daily_market_ticket` | Daily market ticket | Tíkẹ́ẹ̀tì ọjà ojoojúmọ́ | |
| `kind.other` | Something else | Nǹkan mìíràn | |
| `kind.property_rate` | Tenement rate or property rate | Owó ilé tàbí owó ilẹ̀ | |
| `kind.road_sticker` | A road sticker | Sítíkà ojú ọ̀nà | |
| `kind.shop_fee` | Shop fee | Owó ṣọ́ọ̀bù | |
| `kind.slaughter_slab_fee` | Slaughter slab fee | Owó ibi pípa ẹran | |
| `kind.transporter_ticket` | Transport ticket (keke, okada, bus or taxi) | Tíkẹ́ẹ̀tì awakọ̀ (kẹ̀kẹ́, ọ̀kadà, bọ́ọ̀sì tàbí tasí) | |
| `kind.user_charge` | Charge for using a public service | Owó ìlò iṣẹ́ ìjọba | |
| `lang.en` | English | English | |
| `lang.label` | Language | Èdè | |
| `lang.yo` | Yorùbá | Yorùbá | |
| `nav.home` | Levy Check home page | Ojú-ìwé àkọ́kọ́ Levy Check | |
| `pick.amount_hint` | Numbers only, for example 500. | Nọ́ńbà nìkan, fún àpẹẹrẹ 500. | |
| `pick.back` | Back | Padà | |
| `pick.next` | Next | Tẹ̀síwájú | |
| `pick.other_name_hint` | For example: security levy. Do not write anyone's name. | Fún àpẹẹrẹ: owó ààbò. Má ṣe kọ orúkọ ẹnikẹ́ni. | |
| `pick.other_name_label` | What was it called? (optional) | Kí ni orúkọ rẹ̀? (kò pọn dandan) | |
| `pick.progress` | Step {step} of {total} | Ìgbésẹ̀ {step} nínú {total} | |
| `pick.q_kind` | What were you asked to pay for? | Kí ni wọ́n ní kí o sanwó fún? | |
| `pick.submit` | See the answer | Wo ìdáhùn | |
| `place.checkpoint` | Checkpoint or roadblock | Ibùdó àyẹ̀wò tàbí ìdènà ọ̀nà | |
| `place.home` | Home | Ilé | |
| `place.market` | Market | Ọjà | |
| `place.motor_park` | Motor park | Ibùdókọ̀ | |
| `place.other` | Somewhere else | Ibòmíràn | |
| `place.road_junction` | Road junction | Oríta ọ̀nà | |
| `place.shop_premises` | Shop | Ṣọ́ọ̀bù | |
| `receipt.no` | No | Rárá | |
| `receipt.not_sure` | Not sure | Kò dá mi lójú | |
| `receipt.yes` | Yes | Bẹ́ẹ̀ni | |
| `report.back_result` | Back to the answer | Padà sí ìdáhùn | |
| `report.calm` | Do not confront anyone. Ask for a receipt, keep the ticket, and report afterwards. | Má ṣe kọjú ìjà sí ẹnikẹ́ni. Béèrè fún rìsíìtì, tọ́jú tíkẹ́ẹ̀tì náà, kí o sì fi ẹ̀sùn sílẹ̀ lẹ́yìn náà. | |
| `report.cond.for_information` | For information | Fún ìmọ̀ | |
| `report.cond.if_named_on_ticket` | If this office is named on the ticket | Bí orúkọ ọ́fíìsì yìí bá wà lórí tíkẹ́ẹ̀tì | |
| `report.cond.if_no_fix` | If the first office does not fix it | Bí ọ́fíìsì àkọ́kọ́ kò bá yanjú rẹ̀ | |
| `report.cond.if_threats` | If there were threats | Bí ìhalẹ̀mọ́ni bá wà | |
| `report.cond.maladministration` | Because a receipt was not given by an official | Nítorí pé òṣìṣẹ́ ìjọba kò fúnni ní rìsíìtì | |
| `report.contact.address` | Address | Àdírẹ́sì | |
| `report.contact.email` | Email | Ímeèlì | |
| `report.contact.phone` | Phone | Fóònù | |
| `report.contact.portal` | Online portal | Ojú-òpó orí ayélujára | |
| `report.contact.website` | Website | Ojú-òpó ayélujára | |
| `report.contact_source` | Source: {source} | Orísun: {source} | |
| `report.copied` | Copied | A ti ṣe ẹ̀dà | |
| `report.copy` | Copy | Ṣe ẹ̀dà | |
| `report.copy_failed` | Could not copy. Select the text and copy it. | A kò lè ṣe ẹ̀dà. Yan ọ̀rọ̀ náà kí o ṣe ẹ̀dà rẹ̀. | |
| `report.draft_en` | English | Gẹ̀ẹ́sì | |
| `report.draft_title` | Your message | Ọ̀rọ̀ rẹ | |
| `report.draft_to` | Who is the message for? | Ta ni ọ̀rọ̀ náà wà fún? | |
| `report.draft_yo` | Yoruba | Yorùbá | |
| `report.email` | Email | Ímeèlì | |
| `report.fill_in` | Fill in [your name] and [your phone number] yourself before you send it. | Kọ [your name] àti [your phone number] fúnra rẹ kí o tó fi ránṣẹ́. | |
| `report.from_ai` | Drafted with AI | A kọ ọ́ pẹ̀lú AI | |
| `report.from_template` | Drafted from our template | A kọ ọ́ láti inú àwòṣe wa | |
| `report.go_cases` | Open My Cases | Ṣí Àwọn Ẹ̀sùn Mi | |
| `report.handles` | What it handles: {text} | Ohun tí ó ń bójú tó: {text} | |
| `report.no_contacts` | Check the official website for current contact details. | Wo ojú-òpó ayélujára ti ìjọba fún àwọn àlàyé olùbásọ̀rọ̀ tuntun. | |
| `report.none_text` | Check a demand first. Then you can report it from the answer. | Kọ́kọ́ ṣe àyẹ̀wò ìbéèrè owó. Lẹ́yìn náà o lè fi ẹ̀sùn rẹ̀ sílẹ̀ láti inú ìdáhùn. | |
| `report.none_title` | No check to report | Kò sí àyẹ̀wò láti fi ẹ̀sùn rẹ̀ sílẹ̀ | |
| `report.nothing_text` | This answer does not need a report. See the answer for what to do. | Ìdáhùn yìí kò nílò ẹ̀sùn. Wo ìdáhùn náà fún ohun tí o lè ṣe. | |
| `report.nothing_title` | Nothing to report | Kò sí ohun tí a ó fi ẹ̀sùn rẹ̀ sílẹ̀ | |
| `report.offices_title` | Where to report, in this order | Ibi tí o ti lè fi ẹ̀sùn sílẹ̀, ní ìtẹ̀léra yìí | |
| `report.please_check` | Please check this before you use it. | Jọ̀wọ́ ṣàyẹ̀wò èyí kí o tó lò ó. | |
| `report.save` | Save to My Cases | Fi pamọ́ sí Àwọn Ẹ̀sùn Mi | |
| `report.save_failed` | Could not save on this phone. | A kò lè fi pamọ́ sórí fóònù yìí. | |
| `report.saved` | Saved to My Cases on this phone. | A ti fi pamọ́ sí Àwọn Ẹ̀sùn Mi lórí fóònù yìí. | |
| `report.start` | Check a demand | Ṣe àyẹ̀wò ìbéèrè owó | |
| `report.title` | Report this demand | Fi ẹ̀sùn ìbéèrè owó yìí sílẹ̀ | |
| `report.whatsapp` | WhatsApp | WhatsApp | |
| `report.yo_check` | Please check this Yoruba draft before sending. | Jọ̀wọ́ ṣàyẹ̀wò àkọsílẹ̀ Yorùbá yìí kí o tó fi ránṣẹ́. | |
| `scan.change` | Change | Yípadà | |
| `scan.confirm` | Confirm | Fìdí rẹ̀ múlẹ̀ | |
| `scan.error_busy` | Too many tries. Please wait a minute and try again. | Ìgbìyànjú ti pọ̀ jù. Jọ̀wọ́ dúró fún ìṣẹ́jú kan kí o tún gbìyànjú. | |
| `scan.error_generic` | We could not read that. Please try again. | A kò lè kà á. Jọ̀wọ́ gbìyànjú lẹ́ẹ̀kan sí i. | |
| `scan.error_too_large` | The photo or message is too large. Please try a smaller one. | Fọ́tò tàbí ọ̀rọ̀ náà ti tóbi jù. Jọ̀wọ́ gbìyànjú èyí tó kéré. | |
| `scan.field_amount` | Amount in naira | Iye owó ní náírà | |
| `scan.field_collector` | Who asked | Ta ló béèrè | |
| `scan.field_freq` | How often | Ìgbà mélòó | |
| `scan.field_kind` | What it is for | Ohun tí ó wà fún | |
| `scan.field_place` | Place | Ibi | |
| `scan.field_receipt` | Receipt given | Wọ́n fún ọ ní rìsíìtì | |
| `scan.intro` | Take a photo of the ticket, sticker or receipt, or type what happened. Then check what we read. | Ya fọ́tò tíkẹ́ẹ̀tì, sítíkà tàbí rìsíìtì, tàbí kọ ohun tó ṣẹlẹ̀. Lẹ́yìn náà, ṣàyẹ̀wò ohun tí a kà. | |
| `scan.loading` | Reading. Please wait. | À ń kà á. Jọ̀wọ́ dúró. | |
| `scan.not_levy_text` | We cannot give an answer for this. Try again with the ticket, sticker or receipt, or answer a few questions. | A kò lè fún ọ ní ìdáhùn fún èyí. Gbìyànjú lẹ́ẹ̀kan sí i pẹ̀lú tíkẹ́ẹ̀tì, sítíkà tàbí rìsíìtì, tàbí dáhùn ìbéèrè díẹ̀. | |
| `scan.not_levy_title` | This does not look like a levy ticket. | Èyí kò jọ tíkẹ́ẹ̀tì owó-orí. | |
| `scan.not_read` | Not read | A kò kà á | |
| `scan.offline_text` | Reading a photo or a message needs internet. The questions work without internet. | Kíka fọ́tò tàbí ọ̀rọ̀ nílò íntánẹ́ẹ̀tì. Àwọn ìbéèrè ń ṣiṣẹ́ láìsí íntánẹ́ẹ̀tì. | |
| `scan.offline_title` | This needs internet. | Èyí nílò íntánẹ́ẹ̀tì. | |
| `scan.or` | Or | Tàbí | |
| `scan.photo_button` | Take or choose a photo | Ya fọ́tò tàbí yan fọ́tò | |
| `scan.photo_hint` | Photograph the ticket only, not people's faces or plate numbers. You do not need to argue with anyone. | Ya fọ́tò tíkẹ́ẹ̀tì nìkan, kì í ṣe ojú àwọn ènìyàn tàbí nọ́ńbà ọkọ̀. O kò nílò láti bá ẹnikẹ́ni jiyàn. | |
| `scan.privacy` | Your photo is made smaller on your phone, sent only to be read, and never stored. | A máa sọ fọ́tò rẹ di kékeré lórí fóònù rẹ, a fi ránṣẹ́ kí a lè kà á nìkan, a kò sì ní tọ́jú rẹ̀. | |
| `scan.review_hint` | Tap Change to correct a line. Then tap Confirm. | Tẹ Yípadà láti ṣàtúnṣe ìlà kan. Lẹ́yìn náà tẹ Fìdí rẹ̀ múlẹ̀. | |
| `scan.review_title` | We read this. Please correct anything wrong. | Èyí ni ohun tí a kà. Jọ̀wọ́ ṣàtúnṣe ohunkóhun tí kò tọ̀nà. | |
| `scan.start_over` | Start again | Bẹ̀rẹ̀ lẹ́ẹ̀kan sí i | |
| `scan.text_hint` | Up to 2,000 letters. Do not write anyone's name or phone number. | Kò ju lẹ́tà 2,000 lọ. Má ṣe kọ orúkọ tàbí nọ́ńbà fóònù ẹnikẹ́ni. | |
| `scan.text_label` | Type or paste what happened | Kọ tàbí lẹ ohun tó ṣẹlẹ̀ | |
| `scan.text_submit` | Read my message | Ka ọ̀rọ̀ mi | |
| `scan.title` | Read a ticket or a message | Ka tíkẹ́ẹ̀tì tàbí ọ̀rọ̀ kan | |
| `scan.try_again` | Try again | Gbìyànjú lẹ́ẹ̀kan sí i | |
| `scan.unavailable` | Photo and text reading is not available right now. You can still answer a few questions. | Kíka fọ́tò àti ọ̀rọ̀ kò sí ní báyìí. O ṣì lè dáhùn ìbéèrè díẹ̀. | |
| `scan.use_questions` | Answer a few questions | Dáhùn ìbéèrè díẹ̀ | |
| `step.ask_receipt` | Ask for an official receipt or ticket. Keep it, or take a photo of the ticket only (not people's faces). | Béèrè rìsíìtì tàbí tíkẹ́ẹ̀tì ti ìjọba. Tọ́jú rẹ̀, tàbí ya fọ́tò tíkẹ́ẹ̀tì nìkan (kì í ṣe ojú àwọn ènìyàn). | |
| `step.report_after` | Report it afterwards through the offices we show you. | Lẹ́yìn náà, fi ọ̀rọ̀ náà tó àwọn ọ́fíìsì tí a fi hàn ọ́ létí. | |
| `step.stay_calm` | You do not need to argue with anyone. Stay calm and safe. | O kò nílò láti bá ẹnikẹ́ni jiyàn. Fara balẹ̀, kí o sì wà láìléwu. | |
