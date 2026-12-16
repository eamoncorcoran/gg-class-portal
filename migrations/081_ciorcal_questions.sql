-- Ciorcal cainte: the agreed Possible Questions.
--
-- One list for every evening and for all three chats: the basics, then nine
-- numbered topics. Only a ciorcal cainte from the series that still has no
-- questions is filled, so anything edited from the dashboard is left alone
-- and this can be run again safely.

WITH list AS (
  SELECT $q$[
 {
  "q": "Conas atá tú inniu?",
  "lines": [
   "Tá mé go maith, go raibh maith agat (I am well, thank you)",
   "Tá mé go hiontach (I am great)",
   "Tá mé tuirseach (I am tired)"
  ],
  "head": "Na bunrudaí (The basics)"
 },
 {
  "q": "Cad is ainm duit?",
  "lines": [
   "Aoife is ainm dom (My name is Aoife)",
   "Seán is ainm dom (My name is Seán)",
   "Agus cad is ainm duit? (And what is your name?)"
  ]
 },
 {
  "q": "Cad as duit?",
  "lines": [
   "Is as Corcaigh mé (I am from Cork)",
   "Is as Meiriceá mé (I am from America)",
   "Is as Gaillimh mé. Agus tú féin? (I am from Galway. And yourself?)"
  ]
 },
 {
  "q": "Cé mhéad duine atá i do chlann?",
  "lines": [
   "Tá ceathrar i mo chlann (There are four in my family)",
   "Tá cúigear againn (There are five of us)",
   "Tá clann mhór agam (I have a big family)"
  ],
  "head": "1. Mo chlann (My family)"
 },
 {
  "q": "An bhfuil deartháir nó deirfiúr agat?",
  "lines": [
   "Tá deartháir amháin agam (I have one brother)",
   "Tá beirt deirfiúracha agam (I have two sisters)",
   "Níl, is páiste aonair mé (No, I am an only child)"
  ]
 },
 {
  "q": "An bhfuil tú pósta?",
  "lines": [
   "Tá mé pósta (I am married)",
   "Níl mé pósta (I am not married)",
   "Tá páirtí agam (I have a partner)"
  ]
 },
 {
  "q": "An bhfuil páistí agat?",
  "lines": [
   "Tá beirt pháistí agam (I have two children)",
   "Tá mac amháin agam (I have one son)",
   "Níl páistí agam (I have no children)"
  ]
 },
 {
  "q": "Cá bhfuil do chlann ina gcónaí?",
  "lines": [
   "Tá siad ina gcónaí i gCorcaigh (They live in Cork)",
   "Tá mo dheartháir i Sasana (My brother is in England)",
   "Tá siad in aice liom (They are near me)"
  ]
 },
 {
  "q": "An bhfuil peata agat?",
  "lines": [
   "Tá madra agam (I have a dog)",
   "Tá cat agam (I have a cat)",
   "Níl peata agam (I do not have a pet)"
  ]
 },
 {
  "q": "An fearr leat madraí nó cait?",
  "lines": [
   "Is fearr liom madraí (I prefer dogs)",
   "Is fearr liom cait (I prefer cats)",
   "Is breá liom iad araon (I love them both)"
  ]
 },
 {
  "q": "Cá bhfuil tú i do chónaí?",
  "lines": [
   "Tá mé i mo chónaí i Luimneach (I live in Limerick)",
   "Tá mé i mo chónaí faoin tuath (I live in the countryside)",
   "Tá mé i mo chónaí sa chathair (I live in the city)"
  ],
  "head": "2. M'áit chónaithe (Where I live)"
 },
 {
  "q": "An dtaitníonn do cheantar leat?",
  "lines": [
   "Taitníonn sé go mór liom (I like it a lot)",
   "Taitníonn, tá sé ciúin agus deas (Yes, it is quiet and nice)",
   "Tá sé ceart go leor (It is all right)"
  ]
 },
 {
  "q": "An bhfuil tú i do chónaí i dteach nó in árasán?",
  "lines": [
   "Tá mé i mo chónaí i dteach (I live in a house)",
   "Tá árasán agam (I have an apartment)",
   "Tá teach beag agam (I have a small house)"
  ]
 },
 {
  "q": "An bhfuil gairdín agat?",
  "lines": [
   "Tá gairdín mór agam (I have a big garden)",
   "Tá gairdín beag agam (I have a small garden)",
   "Níl gairdín agam (I do not have a garden)"
  ]
 },
 {
  "q": "Cad iad na háiseanna atá i do cheantar?",
  "lines": [
   "Tá siopaí agus páirc ann (There are shops and a park)",
   "Tá leabharlann agus linn snámha ann (There is a library and a swimming pool)",
   "Níl mórán áiseanna ann (There are not many facilities)"
  ]
 },
 {
  "q": "An bhfuil siopaí in aice leat?",
  "lines": [
   "Tá a lán siopaí ann (There are lots of shops)",
   "Tá siopa amháin ann (There is one shop)",
   "Níl, tá mé faoin tuath (No, I am in the countryside)"
  ]
 },
 {
  "q": "An bhfuil an trá in aice leat?",
  "lines": [
   "Tá, is breá liom an trá (Yes, I love the beach)",
   "Níl, tá an trá i bhfad uaim (No, the beach is far from me)",
   "Tá an fharraige in aice liom (The sea is near me)"
  ]
 },
 {
  "q": "An bhfuil an áit ciúin nó gnóthach?",
  "lines": [
   "Tá an áit an-chiúin (The place is very quiet)",
   "Tá an áit gnóthach (The place is busy)",
   "Bíonn sé ciúin san oíche (It is quiet at night)"
  ]
 },
 {
  "q": "Conas atá an aimsir inniu?",
  "lines": [
   "Tá sé fuar (It is cold)",
   "Tá sé fliuch (It is wet)",
   "Tá an ghrian ag taitneamh (The sun is shining)"
  ],
  "head": "3. An aimsir agus mo lá (The weather and my day)"
 },
 {
  "q": "An maith leat an bháisteach?",
  "lines": [
   "Ní maith liom an bháisteach (I do not like the rain)",
   "Is cuma liom (I do not mind)",
   "Is fearr liom an ghrian (I prefer the sun)"
  ]
 },
 {
  "q": "Cén t-am a éiríonn tú ar maidin?",
  "lines": [
   "Éirím ar a seacht a chlog (I get up at seven o'clock)",
   "Éirím go moch (I get up early)",
   "Éirím go déanach ag an deireadh seachtaine (I get up late at the weekend)"
  ]
 },
 {
  "q": "Cad a itheann tú ar maidin?",
  "lines": [
   "Ithim tósta (I eat toast)",
   "Ithim leite (I eat porridge)",
   "Ní ithim bricfeasta (I do not eat breakfast)"
  ]
 },
 {
  "q": "An maith leat an mhaidin?",
  "lines": [
   "Is breá liom an mhaidin (I love the morning)",
   "Ní maith, bím tuirseach (No, I am tired)",
   "Is fearr liom an oíche (I prefer the night)"
  ]
 },
 {
  "q": "Cén t-am a théann tú a chodladh?",
  "lines": [
   "Téim a chodladh ar a deich a chlog (I go to bed at ten o'clock)",
   "Téim a chodladh go luath (I go to bed early)",
   "Téim a chodladh go déanach (I go to bed late)"
  ]
 },
 {
  "q": "An bhfuil tú tuirseach anocht?",
  "lines": [
   "Tá mé an-tuirseach (I am very tired)",
   "Níl, tá mé go breá (No, I am fine)",
   "Tá mé beagáinín tuirseach (I am a little bit tired)"
  ]
 },
 {
  "q": "An bhfuil tú ag obair?",
  "lines": [
   "Tá mé ag obair in oifig (I work in an office)",
   "Is múinteoir mé (I am a teacher)",
   "Níl mé ag obair faoi láthair (I am not working at the moment)"
  ],
  "head": "4. Obair agus Gaeilge (Work and Irish)"
 },
 {
  "q": "An maith leat do phost?",
  "lines": [
   "Is breá liom é (I love it)",
   "Tá sé ceart go leor (It is all right)",
   "Bíonn sé deacair uaireanta (It is hard sometimes)"
  ]
 },
 {
  "q": "An bhfuil tú gnóthach an tseachtain seo?",
  "lines": [
   "Tá mé an-ghnóthach (I am very busy)",
   "Níl mé róghnóthach (I am not too busy)",
   "Tá a lán oibre agam (I have a lot of work)"
  ]
 },
 {
  "q": "An maith leat an Ghaeilge?",
  "lines": [
   "Is breá liom an Ghaeilge (I love Irish)",
   "Is maith, ach tá sí deacair (Yes, but it is hard)",
   "Is teanga álainn í (It is a beautiful language)"
  ]
 },
 {
  "q": "Cén fáth a bhfuil tú ag foghlaim Gaeilge?",
  "lines": [
   "Is breá liom an teanga (I love the language)",
   "Ba mhaith liom a bheith i mo mhúinteoir (I would like to be a teacher)",
   "Tá sí ag teastáil uaim don obair (I need it for work)"
  ]
 },
 {
  "q": "An bhfuil an Ghaeilge deacair?",
  "lines": [
   "Tá sí deacair go leor (It is hard enough)",
   "Níl sí ródheacair (It is not too hard)",
   "Tá an ghramadach deacair (The grammar is hard)"
  ]
 },
 {
  "q": "An labhraíonn tú Gaeilge gach lá?",
  "lines": [
   "Labhraím beagán gach lá (I speak a little every day)",
   "Ní labhraím, faraor (I do not, sadly)",
   "Labhraím Gaeilge sa rang (I speak Irish in class)"
  ]
 },
 {
  "q": "An maith leat spórt?",
  "lines": [
   "Is breá liom spórt (I love sport)",
   "Ní maith liom spórt (I do not like sport)",
   "Is maith liom peil (I like football)"
  ],
  "head": "5. Spórt agus am saor (Sport and free time)"
 },
 {
  "q": "An imríonn tú spórt?",
  "lines": [
   "Imrím peil (I play football)",
   "Imrím leadóg (I play tennis)",
   "Ní imrím spórt ar bith (I do not play any sport)"
  ]
 },
 {
  "q": "An dtéann tú ag siúl?",
  "lines": [
   "Téim ag siúl gach lá (I go walking every day)",
   "Téim ag siúl ag an deireadh seachtaine (I go walking at the weekend)",
   "Ní théim go minic (I do not go often)"
  ]
 },
 {
  "q": "An maith leat a bheith ag snámh?",
  "lines": [
   "Is breá liom a bheith ag snámh (I love swimming)",
   "Ní maith liom an t-uisce fuar (I do not like the cold water)",
   "Téim ag snámh san fharraige (I go swimming in the sea)"
  ]
 },
 {
  "q": "Cad a dhéanann tú i do chuid ama saor?",
  "lines": [
   "Bím ag léamh (I read)",
   "Téim ag siúl (I go walking)",
   "Féachaim ar an teilifís (I watch television)"
  ]
 },
 {
  "q": "An maith leat a bheith ag léamh?",
  "lines": [
   "Is breá liom leabhair (I love books)",
   "Léim gach oíche (I read every night)",
   "Ní léim mórán (I do not read much)"
  ]
 },
 {
  "q": "An maith leat a bheith amuigh faoin aer?",
  "lines": [
   "Is breá liom a bheith amuigh (I love being outside)",
   "Is fearr liom fanacht istigh (I prefer to stay inside)",
   "Is maith, nuair a bhíonn sé tirim (Yes, when it is dry)"
  ]
 },
 {
  "q": "Cén bia is fearr leat?",
  "lines": [
   "Is breá liom píotsa (I love pizza)",
   "Is breá liom sicín (I love chicken)",
   "Is maith liom gach sórt bia (I like every kind of food)"
  ],
  "head": "6. Bia agus deoch (Food and drink)"
 },
 {
  "q": "An maith leat iasc?",
  "lines": [
   "Is breá liom iasc (I love fish)",
   "Ní maith liom iasc (I do not like fish)",
   "Is fearr liom feoil (I prefer meat)"
  ]
 },
 {
  "q": "An maith leat seacláid?",
  "lines": [
   "Is breá liom seacláid (I love chocolate)",
   "Ithim an iomarca seacláide (I eat too much chocolate)",
   "Ní maith liom rudaí milse (I do not like sweet things)"
  ]
 },
 {
  "q": "An maith leat a bheith ag cócaireacht?",
  "lines": [
   "Is breá liom é (I love it)",
   "Ní maith liom é (I do not like it)",
   "Níl mé go maith chuige (I am not good at it)"
  ]
 },
 {
  "q": "Cad a bhí agat don dinnéar inniu?",
  "lines": [
   "Bhí sicín agam (I had chicken)",
   "Bhí pasta agam (I had pasta)",
   "Ní raibh dinnéar agam fós (I have not had dinner yet)"
  ]
 },
 {
  "q": "An fearr leat tae nó caife?",
  "lines": [
   "Is fearr liom tae (I prefer tea)",
   "Is fearr liom caife (I prefer coffee)",
   "Ní ólaim tae ná caife (I do not drink tea or coffee)"
  ]
 },
 {
  "q": "An ólann tú a lán caife?",
  "lines": [
   "Ólaim an iomarca caife (I drink too much coffee)",
   "Ólaim cupán amháin gach lá (I drink one cup every day)",
   "Ní ólaim caife (I do not drink coffee)"
  ]
 },
 {
  "q": "An maith leat an deireadh seachtaine?",
  "lines": [
   "Is breá liom é (I love it)",
   "Bím ag obair ag an deireadh seachtaine (I work at the weekend)",
   "Is é an Satharn an lá is fearr liom (Saturday is my favourite day)"
  ],
  "head": "7. An deireadh seachtaine (The weekend)"
 },
 {
  "q": "Cad a dhéanann tú ar an Satharn?",
  "lines": [
   "Buailim le mo chairde (I meet my friends)",
   "Ligim mo scíth (I relax)",
   "Téim ag siopadóireacht (I go shopping)"
  ]
 },
 {
  "q": "Cad a dhéanann tú ar an Domhnach?",
  "lines": [
   "Téim ag siúl (I go for a walk)",
   "Bíonn dinnéar mór againn (We have a big dinner)",
   "Fanaim sa bhaile (I stay at home)"
  ]
 },
 {
  "q": "An dtéann tú amach ag an deireadh seachtaine?",
  "lines": [
   "Téim amach le mo chairde (I go out with my friends)",
   "Téim amach uaireanta (I go out sometimes)",
   "Is fearr liom fanacht istigh (I prefer to stay in)"
  ]
 },
 {
  "q": "An bhfuil a lán cairde agat?",
  "lines": [
   "Tá a lán cairde agam (I have a lot of friends)",
   "Tá cúpla cara maith agam (I have a couple of good friends)",
   "Tá cara amháin an-mhaith agam (I have one very good friend)"
  ]
 },
 {
  "q": "Cad is ainm do do chara?",
  "lines": [
   "Máire is ainm di (Her name is Máire)",
   "Seán is ainm dó (His name is Seán)",
   "Tá beirt chairde agam, Niamh agus Tomás (I have two friends, Niamh and Tomás)"
  ]
 },
 {
  "q": "An maith leat an phictiúrlann?",
  "lines": [
   "Is breá liom an phictiúrlann (I love the cinema)",
   "Ní théim go minic (I do not go often)",
   "Is fearr liom scannán sa bhaile (I prefer a film at home)"
  ]
 },
 {
  "q": "An maith leat a bheith ag taisteal?",
  "lines": [
   "Is breá liom é (I love it)",
   "Is maith, ach tá sé daor (Yes, but it is expensive)",
   "Is fearr liom fanacht in Éirinn (I prefer to stay in Ireland)"
  ],
  "head": "8. Laethanta saoire (Holidays)"
 },
 {
  "q": "Cá dtéann tú ar saoire?",
  "lines": [
   "Téim go dtí an Spáinn (I go to Spain)",
   "Téim go Ciarraí (I go to Kerry)",
   "Ní théim ar saoire go minic (I do not go on holiday often)"
  ]
 },
 {
  "q": "An maith leat an trá?",
  "lines": [
   "Is breá liom an trá (I love the beach)",
   "Is maith, nuair a bhíonn sé te (Yes, when it is hot)",
   "Ní maith liom an gaineamh (I do not like the sand)"
  ]
 },
 {
  "q": "An raibh tú sa Ghaeltacht riamh?",
  "lines": [
   "Bhí mé i gConamara (I was in Connemara)",
   "Bhí, nuair a bhí mé óg (Yes, when I was young)",
   "Ní raibh, ach ba mhaith liom dul ann (No, but I would like to go)"
  ]
 },
 {
  "q": "Cén séasúr is fearr leat?",
  "lines": [
   "Is fearr liom an samhradh (I prefer the summer)",
   "Is breá liom an fómhar (I love the autumn)",
   "Is fearr liom an geimhreadh (I prefer the winter)"
  ]
 },
 {
  "q": "An maith leat an samhradh?",
  "lines": [
   "Is breá liom an ghrian (I love the sun)",
   "Is breá liom na laethanta fada (I love the long days)",
   "Bíonn sé róthe uaireanta (It is too hot sometimes)"
  ]
 },
 {
  "q": "An maith leat an Nollaig?",
  "lines": [
   "Is breá liom an Nollaig (I love Christmas)",
   "Is maith liom an bia (I like the food)",
   "Bíonn sí gnóthach (It is busy)"
  ]
 },
 {
  "q": "An maith leat ceol?",
  "lines": [
   "Is breá liom ceol (I love music)",
   "Éistim le ceol gach lá (I listen to music every day)",
   "Is maith liom ceol traidisiúnta (I like traditional music)"
  ],
  "head": "9. Ceol agus teilifís (Music and television)"
 },
 {
  "q": "Cén sórt ceoil is fearr leat?",
  "lines": [
   "Is fearr liom popcheol (I prefer pop music)",
   "Is breá liom ceol traidisiúnta (I love traditional music)",
   "Is maith liom gach sórt ceoil (I like every kind of music)"
  ]
 },
 {
  "q": "An seinneann tú ceol?",
  "lines": [
   "Seinnim an giotár (I play the guitar)",
   "Seinnim an fheadóg stáin (I play the tin whistle)",
   "Ní sheinnim, faraor (I do not, sadly)"
  ]
 },
 {
  "q": "An maith leat a bheith ag canadh?",
  "lines": [
   "Is breá liom a bheith ag canadh (I love singing)",
   "Canaim sa charr (I sing in the car)",
   "Níl guth maith agam (I do not have a good voice)"
  ]
 },
 {
  "q": "An bhféachann tú ar an teilifís?",
  "lines": [
   "Féachaim uirthi gach oíche (I watch it every night)",
   "Ní fhéachaim uirthi go minic (I do not watch it often)",
   "Féachaim ar Netflix (I watch Netflix)"
  ]
 },
 {
  "q": "Cén clár is fearr leat?",
  "lines": [
   "Is breá liom cláir ghrinn (I love comedy programmes)",
   "Is maith liom an nuacht (I like the news)",
   "Is breá liom cláir spóirt (I love sports programmes)"
  ]
 },
 {
  "q": "An maith leat scannáin?",
  "lines": [
   "Is breá liom scannáin (I love films)",
   "Is maith liom scannáin ghrinn (I like comedy films)",
   "Is fearr liom leabhair (I prefer books)"
  ]
 }
]$q$::jsonb AS q
)
UPDATE ciorcal_sessions s
SET questions = jsonb_build_array(list.q, list.q, list.q)
FROM list
WHERE s.title = 'Ciorcal Cainte'
  AND s.rounds = 3
  AND s.questions = '[[],[],[]]'::jsonb
  AND s.starts_at >= '2026-12-17'::date;
