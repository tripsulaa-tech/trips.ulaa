// Dialogues and songs for "Dumb Charades". Same idea as the film bank in
// charadesTamilMovies.ts: one line per entry, fields separated by "|", several
// names separated by commas.
//
//   Dialogues:  Line | Film | Year | Actors
//   Songs:      Song | Film | Year | Heroes | Music director | Clue (optional)
//
// These are starter sets: the admin can edit, add (Paste several) or remove
// entries in Admin -> Games -> Dumb Charades -> Dialogues / Songs. Spell each
// person the same way everywhere, because the category pickers match these
// strings exactly (use the same spelling as the film list for actors and heroes).
// Only short, well-known lines and song titles are stored. The song clue is a
// short description of the song's mood, written by us, not a copy of the lyrics.

export const MIN_YEAR = 1930;
export const MAX_YEAR = 2100;

export interface DialogueInput {
  line: string;
  movie: string;
  year: number;
  actors: string[];
}

export interface SongInput {
  title: string;
  movie: string;
  year: number;
  heroes: string[];
  music: string;
  /** Optional hint a team can ask for to work out the song name. */
  clue?: string;
}

const DIALOGUES_RAW = `
En vazhi thani vazhi|Padayappa|1999|Rajinikanth
Naan oru thadava sonna nooru thadava sonna maadhiri|Baashha|1995|Rajinikanth
Aandavan solraan, Arunachalam seiyaran|Arunachalam|1997|Rajinikanth
Kabali da!|Kabali|2016|Rajinikanth
Neruppu da|Kabali|2016|Rajinikanth
Lakka lakka lakka|Chandramukhi|2005|Rajinikanth
Tiger ka hukum|Jailer|2023|Rajinikanth
Poi saavungada|Thevar Magan|1992|Sivaji Ganesan
Vari, vaddi, kisthi|Veerapandiya Kattabomman|1959|Sivaji Ganesan
Kadavul irukkaan kumaru|Dasavatharam|2008|Kamal Haasan
Neenga nallavara, kettavara?|Nayakan|1987|Kamal Haasan
Oru dhadava mudivu pannitta, en pechai naane ketkamaatten|Pokkiri|2007|Vijay
I'm waiting|Thuppakki|2012|Vijay
Bloody sweet|Leo|2023|Vijay
Oru kadha sollatuma sir?|Vikram Vedha|2017|Vijay Sethupathi
`;

const SONGS_RAW = `
Raman Aandalum|Mullum Malarum|1978|Rajinikanth|Ilaiyaraaja|
Senthoora Poove|16 Vayathinile|1977|Kamal Haasan, Rajinikanth|Ilaiyaraaja|
Senorita I Love You|Johnny|1980|Rajinikanth|Ilaiyaraaja|
Nethu Rathiri Yamma|Sakalakala Vallavan|1982|Kamal Haasan|Ilaiyaraaja|
Kannae Kalaimaane|Moondram Pirai|1982|Kamal Haasan|Ilaiyaraaja|
Paadariyen Padippariyen|Sindhu Bhairavi|1985|Sivakumar|Ilaiyaraaja|
Mandram Vandha Thendralukku|Mouna Ragam|1986|Mohan|Ilaiyaraaja|
Enna Satham Indha Neram|Punnagai Mannan|1986|Kamal Haasan|Ilaiyaraaja|
Thenpandi Cheemaiyile|Nayakan|1987|Kamal Haasan|Ilaiyaraaja|
Nila Adhu Vaanathu Mele|Nayakan|1987|Kamal Haasan|Ilaiyaraaja|
Chinna Thaayaval|Thalapathi|1991|Rajinikanth, Mammootty|Ilaiyaraaja|
Rakkamma Kaiya Thattu|Thalapathi|1991|Rajinikanth, Mammootty|Ilaiyaraaja|
Sundari Kannaal Oru Sethi|Thalapathi|1991|Rajinikanth, Mammootty|Ilaiyaraaja|
Kaattukuyilu|Thalapathi|1991|Rajinikanth, Mammootty|Ilaiyaraaja|
Inji Idupazhagi|Thevar Magan|1992|Kamal Haasan, Sivaji Ganesan|Ilaiyaraaja|
Ammaa Endru Azhaikkaatha|Mannan|1992|Rajinikanth|Ilaiyaraaja|
Malarndhum Malaradha|Pasamalar|1961|Sivaji Ganesan|Viswanathan-Ramamoorthy|
Adho Andha Paravai Pola|Aayirathil Oruvan|1965|M. G. Ramachandran|Viswanathan-Ramamoorthy|
Naan Aanaiyittal|Enga Veettu Pillai|1965|M. G. Ramachandran|Viswanathan-Ramamoorthy|
Nalamdhana|Thillana Mohanambal|1968|Sivaji Ganesan|K. V. Mahadevan|
Vandhenda Paalkaaran|Annamalai|1992|Rajinikanth|Deva|
Rekkai Kattikitta|Annamalai|1992|Rajinikanth|Deva|
Naan Autokaaran|Baashha|1995|Rajinikanth|Deva|
Azhagu|Baashha|1995|Rajinikanth|Deva|
Roja Jaaneman|Roja|1992|Arvind Swamy|A. R. Rahman|
Chinna Chinna Aasai|Roja|1992|Arvind Swamy|A. R. Rahman|
Kadhal Rojave|Roja|1992|Arvind Swamy|A. R. Rahman|
Chikku Bukku Rayile|Gentleman|1993|Arjun Sarja|A. R. Rahman|
Anjali Anjali|Duet|1994|Prabhu|A. R. Rahman|
Muqabla|Kaadhalan|1994|Prabhu Deva|A. R. Rahman|
Ennavale|Kaadhalan|1994|Prabhu Deva|A. R. Rahman|
Kuchi Kuchi Rakkamma|Bombay|1995|Arvind Swamy|A. R. Rahman|
Uyire Uyire|Bombay|1995|Arvind Swamy|A. R. Rahman|
Oruvan Oruvan Mudhalali|Muthu|1995|Rajinikanth|A. R. Rahman|
Thillana Thillana|Muthu|1995|Rajinikanth|A. R. Rahman|
Pachai Kiligal Thoalodu|Indian|1996|Kamal Haasan|A. R. Rahman|
Mustafa Mustafa|Kadhal Desam|1996|Abbas, Vineeth|A. R. Rahman|
Vennilave Vennilave|Minsara Kanavu|1997|Prabhu Deva|A. R. Rahman|
Hello Mr. Ethirkatchi|Iruvar|1997|Mohanlal|A. R. Rahman|
Kannodu Kaanbadhellam|Jeans|1998|Prashanth|A. R. Rahman|
Minsara Kanna|Padayappa|1999|Rajinikanth|A. R. Rahman|
Vetri Kodi Kattu|Padayappa|1999|Rajinikanth|A. R. Rahman|
Uppu Karuvadu|Mudhalvan|1999|Arjun Sarja|A. R. Rahman|
Pachai Nirame|Alaipayuthey|2000|R. Madhavan|A. R. Rahman|Pachai niramaaga theriyum indha ulagathil, un ninaivugal mattum pala vannangalil ennai sutri varugiradhu.
September Madham|Alaipayuthey|2000|R. Madhavan|A. R. Rahman|
Snehidhane|Alaipayuthey|2000|R. Madhavan|A. R. Rahman|En nenjukkul vandhu nee enna seydhaai? En kanavugal ellaam un mugathaiye sutri valam varugiradhu.
Kannathil Muthamittal|Kannathil Muthamittal|2002|R. Madhavan|A. R. Rahman|
Munbe Vaa|Sillunu Oru Kaadhal|2006|Suriya|A. R. Rahman|Oru murai unnai paartha podhe en manasu unnidam vandhu vittadhu. Unnodu vaazhum naatkalai ninaithu en idhayam aasai padugiradhu.
Style|Sivaji|2007|Rajinikanth|A. R. Rahman|
Vaaji Vaaji|Sivaji|2007|Rajinikanth|A. R. Rahman|
Arima Arima|Enthiran|2010|Rajinikanth|A. R. Rahman|
Kilimanjaro|Enthiran|2010|Rajinikanth|A. R. Rahman|
Hosanna|Vinnaithaandi Varuvaayaa|2010|Silambarasan|A. R. Rahman|En idhayathil nee vandhu amarndha pinbu, unnai thavira veru yaaraiyum ninaikka mudiyavillai.
Mannipaaya|Vinnaithaandi Varuvaayaa|2010|Silambarasan|A. R. Rahman|
Nenjae Ezhu|Maryan|2013|Dhanush|A. R. Rahman|
Mental Manadhil|OK Kanmani|2015|Dulquer Salmaan|A. R. Rahman|En manadhil irukkum aasaigal ellaam unnai sutriye irukkindrana. Unnodu vaazhum ovvoru naalum oru pudhu anubavam.
Maya Nadhi|Kabali|2016|Rajinikanth|Santhosh Narayanan|
Azhagiye|Kaatru Veliyidai|2017|Karthi|A. R. Rahman|Unna paarkkum podhellaam enakku pudhu puthu kanavugal varugindrana. Unnudan serndhu vaazhum naalai ninaithu magizhgiren.
Aalaporaan Thamizhan|Mersal|2017|Vijay|A. R. Rahman|En kaadhalukku oru mozhi irundhaal adhu un peyaraaga irukkum. En uyirukkul nee endrum vaazhgiraai.
Simtaangaran|Sarkar|2018|Vijay|A. R. Rahman|
Verithanam|Bigil|2019|Vijay|A. R. Rahman|
Ponni Nadhi|Ponniyin Selvan: I|2022|Vikram, Karthi, Jayam Ravi|A. R. Rahman|
Vaseegara|Minnale|2001|R. Madhavan|Harris Jayaraj|Unnai paarkkum ovvoru muraiyum en manadhil yedho oru maattram. Un sirippai paartha pinbu enakku indha ulagam pudhusa therigiradhu.
Uyirin Uyire|Kaakha Kaakha|2003|Suriya|Harris Jayaraj|Unnai ninaithu naan paarkkum indha vaanam kooda azhagaaga therigiradhu. Un kaadhal ennai pudhu ulagathukku azhaithu selgiradhu.
Vizhi Moodi|Ayan|2009|Suriya|Harris Jayaraj|
Vaarayo Vaarayo|Aadhavan|2009|Suriya|Harris Jayaraj|
Nenjukkul Peidhidum|Vaaranam Aayiram|2008|Suriya|Harris Jayaraj|Oru siru paarvaiyil thodangiya indha kaadhal, en vaazhkai muzhuvadhum thodarattum endru aasai padugiren.
Anal Mele Panithuli|Vaaranam Aayiram|2008|Suriya|Harris Jayaraj|
Yamma Yamma|7aum Arivu|2011|Suriya|Harris Jayaraj|
Google Google|Thuppakki|2012|Vijay|Harris Jayaraj|
Danga Maari|Anegan|2015|Dhanush|Harris Jayaraj|
Why This Kolaveri Di|3|2012|Dhanush|Anirudh Ravichander|Enna solla pogirai endru theriyama naan kaathirukkiren. Un paarvaiyil irukkum ragasiyathai kandupidikka en manasu aasai padugiradhu.
Kannazhaga|3|2012|Dhanush|Anirudh Ravichander|Unnodu irukkum andha siru nimidangal kooda enakku periya santhosham. Nee pakkathil irundhaal enakku ulagame thevai illai.
Selfie Pulla|Kaththi|2014|Vijay|Anirudh Ravichander|
Amma Amma|Velaiilla Pattadhari|2014|Dhanush|Anirudh Ravichander|En manadhil irukkum sogathai marakka un ninaivugal mattum podhum. Nee enakku kodutha anbu endrum en kooda irukkum.
Aaluma Doluma|Vedalam|2015|Ajith Kumar|Anirudh Ravichander|Thalaivan entry koduthaal saththam vaanathai thodum. Namma kondaattathukku mudive illai.
Sirikkadhey|Remo|2016|Sivakarthikeyan|Anirudh Ravichander|
Marana Mass|Petta|2019|Rajinikanth|Anirudh Ravichander|Unnudaiya kaadhalai naan unara aarambithadhum en ulagam pudhusaaga maarivittadhu. Unnodu irukka en manasu thudikkiradhu.
Vaathi Coming|Master|2021|Vijay|Anirudh Ravichander|Indha ooru, indha makkal, indha sandhosham ellame namma kaiyil. Kaalgalai niruthaama aadu, idhu namma neram.
Chellamma|Doctor|2021|Sivakarthikeyan|Anirudh Ravichander|
Arabic Kuthu|Beast|2022|Vijay|Anirudh Ravichander|Kaalam kadandhu ponaalum namma ninaivugal maaradhu. Serndhu siritha andha naatkalai marakka mudiyuma?
Jalabulajangu|Don|2022|Sivakarthikeyan|Anirudh Ravichander|
Pathala Pathala|Vikram|2022|Kamal Haasan|Anirudh Ravichander|
Kaavaalaa|Jailer|2023|Rajinikanth|Anirudh Ravichander|Unna paarkkum podhu en manasu control-il irukka maattengudhu. Unnudaiya azhagil naan muzhudhum tholaindhu ponen.
Hukum|Jailer|2023|Rajinikanth|Anirudh Ravichander|Unnai paarkkum podhellaam en manadhil oru pudhu aasai pirakkiradhu. Unnodu irukkum neram dhaan enakku migavum pidikkum.
Naa Ready|Leo|2023|Vijay|Anirudh Ravichander|Indha ulagathaiye marandhu namma ishtathukku aadalaam. Indha nodiyai rasithu vaazhvom.
My Name Is Billa|Billa|2007|Ajith Kumar|Yuvan Shankar Raja|
Vilaiyaadu Mankatha|Mankatha|2011|Ajith Kumar|Yuvan Shankar Raja|
Rowdy Baby|Maari 2|2018|Dhanush|Yuvan Shankar Raja|Oru pakkam sandhosham, innoru pakkam kaadhalin vali. En idhayam sollum kadhaiyai yaar vandhu ketpaargal?
Whistle Podu|The Greatest of All Time|2024|Vijay|Yuvan Shankar Raja|
Manmadha Raasa|Thiruda Thirudi|2003|Dhanush|Dhina|En manasu oru pakkam pogudhu, en kaalgal innoru pakkam aadudhu. Indha paattukku aadaama irukka mudiyuma?
Appadi Podu|Ghilli|2004|Vijay|Vidyasagar|Ooru motham namma aattathai paarkka vandhirukku. Kaadhalum sandhoshamum serndhu indha raathiriyai oru kondaatamaaga maatrugiradhu.
Poo Vaasam|Anbe Sivam|2003|Kamal Haasan|Vidyasagar|
Ovvoru Pookalume|Autograph|2004|Cheran|Bharadwaj|
Kallai Mattum|Dasavatharam|2008|Kamal Haasan|Himesh Reshammiya|
Unnai Kaanadhu Naan|Vishwaroopam|2013|Kamal Haasan|Shankar-Ehsaan-Loy|
Jithu Jilladi|Theri|2016|Vijay|G. V. Prakash Kumar|
Veyyon Silli|Soorarai Pottru|2020|Suriya|G. V. Prakash Kumar|
Hey Minnale|Amaran|2024|Sivakarthikeyan|G. V. Prakash Kumar|
Adchithooku|Viswasam|2019|Ajith Kumar|D. Imman|
Ranjithame|Varisu|2023|Vijay|Thaman S|En uyiril kalandha un ninaivugalai yaaralum azhikka mudiyadhu. Kaalam maarinaalum en kaadhal maaradhu.
Chilla Chilla|Thunivu|2023|Ajith Kumar|Ghibran|Namma friendship-ku endrum break illai. Sandhosham vandhaalum sogam vandhaalum nanbargal serndhu iruppom.
Kaathalae Kaathalae|96|2018|Vijay Sethupathi|Govind Vasantha|
Yaanji|Vikram Vedha|2017|R. Madhavan, Vijay Sethupathi|Sam C. S.|Oru murai unnudan pesinaal podhum, en manadhil pala kelvigalukku badhil kidaikkum. Unnudaiya anbu enakku romba pidikkum.
Rakita Rakita Rakita|Jagame Thandhiram|2021|Dhanush|Santhosh Narayanan|
New York Nagaram|Sillunu Oru Kaadhal|2006|Suriya|A. R. Rahman|New York nagarathil irundhaalum en manadhil un ninaivu mattum dhaan. Thanimaiyil un kuralai ketka en uyir aengugiradhu.
Oru Maalai|Ghajini|2005|Suriya|Harris Jayaraj|En kaadhal solla vaarthaigal thevai illai. En kangal pesum mozhiyae nee purindhukondaal podhum.
Suttrum Vizhi|Ghajini|2005|Suriya|Harris Jayaraj|Mazhaiyil nanaindha andha ninaivugal, indrum en manadhil pudhusaaga malargindrana.
Kangal Irandal|Subramaniapuram|2008|Jai|James Vasanthan|Kaatril varum un vaasam ennai engayo azhaithu selgiradhu. Un arugil irukkum podhu enakku veru edhuvum thevai illai.
Anbil Avan|Vinnaithaandi Varuvaayaa|2010|Silambarasan|A. R. Rahman|Unnudaiya ninaivugal ennai thodarum podhu, iravu kooda pagal pola azhagaaga maarugiradhu.
Engeyum Kaadhal|Engeyum Kaadhal|2011|Jayam Ravi|Harris Jayaraj|Kaadhal vandhaal manasu eppadi maarum endru unnai paartha piragudhaan purindhukonden.
Venmathi Venmathiye|Minnale|2001|R. Madhavan|Harris Jayaraj|Unnodu serndhu pogum paadhaiyil, ovvoru nodiyum enakku oru azhagiya ninaivaaga maarugiradhu.
Azhagiya Theeye|Minnale|2001|R. Madhavan|Harris Jayaraj|En kaadhalukku nee dhaan artham. Unnodu irukkum ovvoru nodiyum enakku oru varam.
Kadhal Sadugudu|Alaipayuthey|2000|R. Madhavan|A. R. Rahman|En uyirukkul nee kalandhu vittai. Unnai marakka ninaithaalum en manasu adhai yetrukkollavillai.
Mundhinam Paarthene|Vaaranam Aayiram|2008|Suriya|Harris Jayaraj|Oru naalum marakka mudiyadha andha sandhippu, en vaazhkaiyin azhagiya thiruppamaaga irundhadhu.
Paartha Mudhal Naale|Vettaiyaadu Vilaiyaadu|2006|Kamal Haasan|Harris Jayaraj|Unnai thedi varum en paarvai, ovvoru idathilum un mugathaiye thedugiradhu.
Ondra Renda|Kaakha Kaakha|2003|Suriya|Harris Jayaraj|Unna paarkkaamal ponaal en manasu amaidhi adaiyaadhu. Un sirippu dhaan enakku piditha isai.
Arjunar Villu|Ghilli|2004|Vijay|Vidyasagar|Veeramum vegamum kalandhu varum indha payanathil, thadaigalai thaandi vetri pera manasu thudikkiradhu.
Kokkara Kokkarako|Ghilli|2004|Vijay|Vidyasagar|Sandhoshathukku alave illai, indha ooru thiruvizha maadhiri irukku. Ellaarum serndhu aattam pottu kondadalaam.
Dole Dole|Pokkiri|2007|Vijay|Mani Sharma|Unna paarkkum podhu enakku oru pudhu energy varudhu. En kaadhalai solla vaarthaigal thevai illai, indha aattame podhum.
Aadungada Yennai Suththi|Pokkiri|2007|Vijay|Mani Sharma|Namma style-ai paarthu ooru motham thirumbi paarkkanum. Namma entry vandhaale sandhoshamum saththamum adhigamaagum.
Where Is The Party|Silambattam|2008|Silambarasan|Yuvan Shankar Raja|Party aarambichachu, friends ellaarum vandhachu. Indha night mudiyum varaikkum aattam nirka koodaadhu.
Naaka Mukka|Kadhalil Vizhunthen|2008|Nakul|Vijay Antony|Oru chinna isai ketta podhum, kaalgal thaanaga aadum. Indha paattoda energy-ai yaaralum marakka mudiyadhu.
Enna Solla Pogirai|Kandukondain Kandukondain|2000|Ajith Kumar, Mammootty|A. R. Rahman|Unnai paarkkum podhellaam en manadhil aayiram kelvigal varugindrana. Un paarvaiyil naan tholaindhu pogiren.
Kadhal Vandhale|Singam|2010|Suriya|Devi Sri Prasad|Unnodu pesum ovvoru vaarthaiyum enakku oru pudhu anubavam. En kaadhalai solla naan innum thayangi nirkiren.
En Kadhal Solla|Paiyaa|2010|Karthi|Yuvan Shankar Raja|En manadhil irukkum aasaiyai unnidam solla ninaikkiren. Aanaal unnai paarkkum podhellaam vaarthaigal marandhu pogindrana.
Ennamo Yeadho|Ko|2011|Jiiva|Harris Jayaraj|En uyirukku pakkathil nee irundhaal podhum. Indha ulagathil veru edhuvum enakku mukkiyam illai.
Oru Devathai|Vaamanan|2009|Jai|Yuvan Shankar Raja|Oru kanavu pola nee vandhu en manadhai thottu sendraai. Andha ninaivugalai marakka ennaal mudiyavillai.
Ava Enna Enna|Vaaranam Aayiram|2008|Suriya|Harris Jayaraj|Unnudaiya kangalil enakku oru pudhu ulagame therigiradhu. Unnodu vaazhum aasai naalukku naal adhigamaagudhu.
Pookkal Pookkum|Madrasapattinam|2010|Arya|G. V. Prakash Kumar|Kaadhal ennum vaarthaiyai vida un ninaivu peridhu. Unnai paarkkaamal irukkum nerangal enakku migavum neelamaaga therigiradhu.
Idhu Varai|Goa|2010|Jai|Yuvan Shankar Raja|En manadhin orathil oru ragasiyam irukkiradhu. Adhai unnidam sollum naalukkaaga naan kaathirukkiren.
Yaar Indha Saalai Oram|Thalaivaa|2013|Vijay|G. V. Prakash Kumar|Unnudaiya sirippu enakku piditha paadal pola irukkiradhu. Adhai kettaale en sogangal ellaam marandhu pogindrana.
Nee Paartha Vizhigal|3|2012|Dhanush|Anirudh Ravichander|Enna nadandhaalum unnodu irukka vendum endru aasai. Indha payanam engum mudiyamaal thodara vendum.
Mun Andhi|7aum Arivu|2011|Suriya|Harris Jayaraj|Kaadhal vandha pinbu en vaazhkaiyin ovvoru pakkamum azhagaaga maarivittadhu. Unnodu irukkum neram mattum seekiram mudindhu pogiradhu.
Idhazhin Oram|3|2012|Dhanush|Anirudh Ravichander|En idhayathil irukkum unarvugalai isaiyaaga solla ninaikkiren. Nee ketkum podhu en kaadhalai purindhukolvaai endru nambugiren.
Po Nee Po|3|2012|Dhanush|Anirudh Ravichander|Unna paarkkaamal irukkum podhu en manasu amaidhi izhandhu pogiradhu. Un kural kettaal mattume enakku nimmadhi kidaikkiradhu.
Thalli Pogathey|Achcham Yenbadhu Madamaiyada|2016|Silambarasan|A. R. Rahman|Oru pakkam kaadhal, innoru pakkam bayam. Unnidam en manadhai thirandhu solla enakku innum thairiyam varavillai.
Rasaali|Achcham Yenbadhu Madamaiyada|2016|Silambarasan|A. R. Rahman|Naan pogum vazhiyellaam un ninaivugal vandhu ennai thodarugindrana. En kaadhalukku mudivu enbadhe illai.
Un Vizhigalil|Maan Karate|2014|Sivakarthikeyan|Anirudh Ravichander|En kaadhalai nee purindhukollum naalukkaaga kaathirukkiren. En kangal sollum unmaiyai un manasu ketkattum.
Don'u Don'u Don'u|Maari|2015|Dhanush|Anirudh Ravichander|Kaadhal vandha udane manasu oru pudhu paadhaiyil payanam seigiradhu. Unnodu serndhu irukkum podhu ellame marandhu pogiradhu.
Parandhu Sella Vaa|OK Kanmani|2015|Dulquer Salmaan|A. R. Rahman|Unnai ninaithu naan sirikkum podhu, ennai sutri irukkum ulagamum azhagaaga maarugiradhu.
Neethane|Mersal|2017|Vijay|A. R. Rahman|Namma ooru, namma makkal, namma mozhi endru sollum podhu nenjam perumaiyaal nirambugiradhu.
Ilamai Thirumbudhe|Petta|2019|Rajinikanth|Anirudh Ravichander|Thalaivan vandhaal makkalin aaravaaram vaanathai thodum. Indha aattathukku ellaarum ready-a irukkanum.
Yaaro Ivan|Udhayam NH4|2013|Siddharth|G. V. Prakash Kumar|Unnai paartha andha nodiyil en manasu unnidam tholaindhu vittadhu. En kangalil theriyum kaadhalai nee mattum purindhukol.
Karuppu Vellai|Vikram Vedha|2017|R. Madhavan, Vijay Sethupathi|Sam C. S.|Kaadhalin paadhaiyil naam iruvarum serndhu nadandhaal, endha thadaiyum nammai pirikka mudiyadhu.
Pogatha Yennavittu|Vikram Vedha|2017|R. Madhavan, Vijay Sethupathi|Sam C. S.|En manadhil irukkum vali yaarukkum theriyadhu. Aanaal en kangal pesum mozhi ella unmaiyaiyum sollividum.
Naan Nee|Madras|2014|Karthi|Santhosh Narayanan|En vaazhkaiyil nee vandha pinbu, naan paarkkum ovvoru vishayamum azhagaaga maarivittadhu.
Aasai Oru Pulveli|Attakathi|2012|Dinesh|Santhosh Narayanan|Un paarvaiyil vizhundhu naan enna marandhu ponen. Unnudan vaazhum aasai en manadhil aazhamaga veroonriyadhu.
Aadi Pona Aavani|Attakathi|2012|Dinesh|Santhosh Narayanan|Namma kaadhalukku yaarudaiya anumadhiyum thevai illai. En idhayam unnai therndheduthuvittadhu.
Kannaana Kanney|Viswasam|2019|Ajith Kumar|D. Imman|Unnai pirindhu vaazhum indha naatkalil, enakku aarudhal tharuvadhu pazhaiya ninaivugal mattume.
Enjoy Enjaami|Enjoy Enjaami (single)|2021||Santhosh Narayanan|En manasu un pakkam vandhu vittadhu. Unnudan irukkum podhu enakku ellame pudhu artham tharugiradhu.
Megham Karukatha|Thiruchitrambalam|2022|Dhanush|Anirudh Ravichander|Unnodu serndhu pogum indha payanam romba azhagaaga irukkiradhu. Kaadhalin ovvoru tharunathaiyum naan rasikka ninaikkiren.
Thenmozhi|Thiruchitrambalam|2022|Dhanush|Anirudh Ravichander|Enakku piditha vishayangalil nee dhaan mudhal idam. Un sirippai paarkka naan edhaiyum seiven.
Life of Pazham|Thiruchitrambalam|2022|Dhanush|Anirudh Ravichander|Oru murai nee ennai azhaithaal podhum, endha idathil irundhaalum unnai thedi vandhu viduven.
Jimikki Ponnu|Varisu|2023|Vijay|Thaman S|Unnudaiya kangalil theriyum andha azhagai paarthu naan ennaiye marandhu ponen. Unnai mattum ninaithu en naatkal pogindrana.
Badass|Leo|2023|Vijay|Anirudh Ravichander|Enna nadandhaalum naan tholvi adaiya maatten. En vazhiyai naane uruvaakki vetriyai thedi poven.
Manasilayo|Vettaiyan|2024|Rajinikanth|Anirudh Ravichander|Oru chinna paarvai, oru azhagiya sirippu. Idhai vida enakku veru enna vendum endru en manasu ketkiradhu.
Monica|Coolie|2025|Rajinikanth|Anirudh Ravichander|Indha ulagathil aayiram per irundhaalum, en kangal theduvadhu unnai mattum dhaan. Unnodu irukka en manasu aasai padugiradhu.
Chikitu|Coolie|2025|Rajinikanth|Anirudh Ravichander|Namma rendu perum serndhu irundhaal podhum, endha idamum sorgam pola maarividum. Indha kaadhalukku mudive vendaam.
Powerhouse|Coolie|2025|Rajinikanth|Anirudh Ravichander|En manadhil irukkum kaadhalai isaiyaaga maatrinaal, adhu un peyarai mattume sollum.
Thalapathy Kacheri|The Greatest of All Time|2024|Vijay|Yuvan Shankar Raja|Oru naal nee ennai ninaithu paarppaai endru nambugiren. Andha oru naalukkaaga naan innum kaathirukkiren.
Chinna Chinna Kangal|The Greatest of All Time|2024|Vijay|Yuvan Shankar Raja|Unnudaiya azhagai paarthu en manasu mayangudhu. Un kooda pesum podhu neram eppadi pogiradhu endre theriyavillai.
Two Two Two|Kaathuvaakula Rendu Kaadhal|2022|Vijay Sethupathi|Anirudh Ravichander|En kaadhalai solla oru sandharppam thedi alaigiren. Nee en pakkathil vandhaal en idhayam vegamaaga thudikkiradhu.
Achacho|Aranmanai 4|2024|Sundar C|Hiphop Tamizha|Unnudaiya anbu enakku oru pudhu balathai kodukkiradhu. Vaazhkaiyil endha thadai vandhaalum unnai ninaithu munneruven.
Kangal Edho|Chithha|2023|Siddharth|Santhosh Narayanan|En manadhil oru paadal olikkiradhu, adhan ovvoru variyilum un mugam therigiradhu. Unnodu irukkum aasai mattum kuraiyavillai.
Adiye|Bachelor|2021|G. V. Prakash Kumar|G. V. Prakash Kumar|Namma ooru sandhoshathil aadum podhu, namma manasum serndhu aadugiradhu. Indha kondaattathai yaaralum nirutha mudiyadhu.
Nira|Takkar|2023|Siddharth|Nivas K. Prasanna|Unnudan vaazhum ovvoru naalum enakku pudhu kanavu. Un kaiyai pidithu indha ulagathai sutri vara aasai.
Mallipoo|Vendhu Thanindhathu Kaadu|2022|Silambarasan|A. R. Rahman|Enna marandhu naan un pinnaal vandhu vitten. Unnudaiya oru paarvai en vaazhkaiyaiye maatrivittadhu.
Vaa Vaathi|Vaathi|2023|Dhanush|G. V. Prakash Kumar|Oru murai nee sirithaal podhum, en manadhil irukkum sogam ellaam maraindhu pogum. Unnodu irukkum andha nimidam enakku romba mukkiyam.
Unakku Thaan|Chithha|2023|Siddharth|Santhosh Narayanan|En kaadhalukku vayadhum illai, mudivum illai. Indha jenmam mattum podhaadhu endru en manasu sollugiradhu.
Aga Naga|Ponniyin Selvan: II|2023|Vikram, Karthi, Jayam Ravi|A. R. Rahman|En vaazhkaiyin ovvoru paadhaiyilum nee ennodu irukka vendum. Unnodu serndhu ezhudhum namma kathai endrum mudiyakkoodadhu.
Aasa Kooda|Aasa Kooda (single)|2025||Sai Abhyankkar|Unnodu serndhu pogum indha kaadhal payanam, en vaazhkaiyil marakka mudiyadha oru anubavam.
Katchi Sera|Katchi Sera (single)|2024||Sai Abhyankkar|En idhayam sollum ragasiyathai unakku puriya vaikka ninaikkiren. Unnudaiya anbu enakku endrum vendum.
Sithira Puthiri|Sithira Puthiri (single)|2025|||Enna suththi enna nadandhaalum en manasu un pakkam dhaan irukkum. Unnai ninaikkum podhu enakku oru thani sandhosham.
`;

const split = (s: string) => s.split(',').map(x => x.trim()).filter(Boolean);

const lines = (raw: string) => raw.split('\n').map(l => l.trim()).filter(Boolean);

/** The dialogues that ship with the app, as editable records. */
export const DEFAULT_DIALOGUE_INPUTS: DialogueInput[] = lines(DIALOGUES_RAW).map(l => {
  const [line, movie, year, actors] = l.split('|');
  return { line: line.trim(), movie: (movie ?? '').trim(), year: Number(year), actors: split(actors ?? '') };
});

/** The songs that ship with the app, as editable records. */
export const DEFAULT_SONG_INPUTS: SongInput[] = lines(SONGS_RAW).map(l => {
  const [title, movie, year, heroes, music, clue] = l.split('|');
  const song: SongInput = { title: title.trim(), movie: (movie ?? '').trim(), year: Number(year), heroes: split(heroes ?? ''), music: (music ?? '').trim() };
  if ((clue ?? '').trim()) song.clue = clue.trim();
  return song;
});

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const names = (v: unknown) => (Array.isArray(v) ? v.map(x => text(x, 60)).filter(Boolean).slice(0, 8) : []);
const yearOf = (v: unknown) => {
  const y = Math.round(Number(v));
  return Number.isFinite(y) && y >= MIN_YEAR && y <= MAX_YEAR ? y : null;
};

/** Cleans one dialogue; null when it has no line or a believable year. */
export function cleanDialogue(raw: unknown): DialogueInput | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;
  const line = text(d.line, 140);
  const year = yearOf(d.year);
  if (!line || year === null) return null;
  return { line, movie: text(d.movie, 80), year, actors: names(d.actors) };
}

/** Cleans one song; null when it has no title or a believable year. */
export function cleanSong(raw: unknown): SongInput | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  const title = text(s.title, 80);
  const year = yearOf(s.year);
  if (!title || year === null) return null;
  const clue = text(s.clue, 300);
  const song: SongInput = { title, movie: text(s.movie, 80), year, heroes: names(s.heroes), music: text(s.music, 60) };
  if (clue) song.clue = clue;
  return song;
}
