# West Coast Challenge - Voorbereiden en Onderweg

Open [index.html](index.html) rechtstreeks in een browser. De aangeleverde Garmin-route
is ingebouwd; een andere aaneengesloten GPX-track of GPX-route kan lokaal worden geladen.
Er is geen server, installatie of Garmin-login nodig.

## Start en onderdelen

Beide pagina's openen met dezelfde donkere startpagina. De huidige video van de
loper begint; daarna volgen `20261025_081635`, `20261025_101800` en `Videoproject`.
Na de laatste video begint de hele reeks opnieuw. Alle vier video's zijn
ingebouwd als MP4/H.264 en spelen zonder geluid, ook bij lokaal openen.
De home toont `12 december 2026 · 04:30`, een live-afteller zonder "Nog",
de WCC-website als URL en klein `© 2026 Peter Hofstee - fouten voorbehouden.`
Rechtsboven opent een klein info-icoon **Over deze app**: het idee van Peter &
Lennart als deelnemers, wat elk onderdeel doet en dat dit geen officiële WCC-app is.
Bij het eerste bezoek verschijnt deze uitleg één seconde en krimpt dan naar het icoon.
Elk venster in de apps sluit met de sluitknop, Escape of een klik buiten het venster.
Een schakelaar kiest **Strijders** (standaard, intern `deelnemer`) of **Supporters**
(intern `supporter`). De rol wordt
onthouden (`wcc-role-v1`), ook na herladen en bij wisselen tussen de apps. De
onderdelen krijgen geen extra kader of automatische focus. De startpagina wacht op een keuze:
Strijders zien **Voorbereiden** (knelpunten, hoogwater en opgangen per stuk;
`strandknelpunten.html`) en **Onderweg** (volgende wissel, opgang en navigatie;
`index.html`); Supporters zien alleen
**Supporters**: het team, jouw locatie en ontmoetingsplekken op één kaart.
Een onderdeel openen verandert je rolkeuze niet. Bij wisselen tussen lokale
HTML-bestanden wordt de rol via `wcc-role` overgedragen, bewaard en vervolgens
uit de URL verwijderd, net als de kaartlaag. De website-URL en donatielink staan
als oranje knoppen onder het **(i)** bij **Over deze app**: **WCC-website** en
**Doneer aan ons team**. Doneren gaat naar
[Onverantwoord Fanatiek](https://www.samenvoorknrm.nl/fundraisers/onverantwoord-fanatiek),
ook vanuit het menu. De noodnummers en copyrightregel blijven onderaan de home;
op kleine schermen kan de home scrollen.
Bovenaan het menu staat **Nood op zee of strand** met belknoppen **112** en
**Kustwacht 0900-0111**: de KNRM heeft geen eigen publiek noodnummer en wordt via
de Kustwacht gealarmeerd ([knrm.nl/alarmeren](https://www.knrm.nl/alarmeren)).
Onder de onderdelen staat **Doneer aan de KNRM →**.
Strijders hebben op de home naast **Onderweg** een WhatsApp-groene icoonknop
(72 pixels breed, even hoog als Onderweg, zonder tekst). In Onderweg is de knop
44 × 44 pixels en staat deze rechts van de
positie-informatie boven de kaart en heet voor schermlezers **Deel onze locatie via WhatsApp**.
Supporters ontvangen de teampositie via de gedeelde link; zij hebben geen knop om
hun eigen locatie te delen of handmatig een waarneming toe te voegen.
De knoppen delen met een druk, zonder invoerformulier. Vóór wedstrijddag deelt Onderweg
de getoonde **Onze positie** met het bijbehorende tijdstip; de home deelt het routepunt
van de tijdbalk en teamsnelheid. Vanaf wedstrijddag haalt de app de huidige GPS-positie op
en opent WhatsApp in hetzelfde tabblad, zonder pop-up of extra tabblad.
De app gebruikt rechtstreeks `https://api.whatsapp.com/send?text=...`, zodat
de ren- en aanmoedigingsemoji behouden blijven. De `wa.me`-doorverwijzing wordt
overgeslagen omdat die deze emoji's door vervangingstekens kan vervangen.
Bij een GPS-fout blijft de app staan en wordt de fout gemeld.
De vaste korte app-link is **https://is.gd/wcc26** en verwijst naar de
gepubliceerde supporterpagina. WhatsApp gebruikt diezelfde korte link met
`#g=breedte,lengte,nauwkeurigheid,tijd` (ook bij lokaal openen).
Positie en tijd staan in het URL-fragment: de verkortingsdienst krijgt alleen de
vaste app-link, niet de coördinaten. De browser neemt het fragment mee naar de app.
Een zelf gehoste kopie blijft rechtstreeks naar de eigen supporterpagina linken.
Wie de link opent komt als Supporter in
**Supporters**; de positie wordt op de route gezet en met de tijd van het delen als
waarneming **Gedeelde GPS-locatie** toegevoegd (eenmalig per tijdstip). Ligt de positie te ver
van de route of voor de start, dan meldt de app dat en voegt niets toe.
Eventuele locatietoestemming blijft nodig; de ontvanger kiezen en verzenden doe je in WhatsApp.
Oude links met `?g=` of `wcc-gps` blijven werken. De korte locatielink opent direct de supporterkaart;
rol, onderdeel en standaardafstand hoeven niet meer in de URL.
Het compacte WhatsApp-tekstbericht begint met **🏃 De West Coast Challenge: om … zijn/waren we …**,
met het tijdstip, de dichtstbijzijnde plaats, afgelegde kilometers afgerond op hele kilometers,
resterende afstand en verwachte finish op basis van de ingestelde teamsnelheid
(zonder stops). Ook de resterende en hemelsbrede afstanden worden als hele kilometers
getoond; de finishberekening behoudt de oorspronkelijke precisie.
Daarna volgt **📣 Kom je ons aanmoedigen? Vind ons op:** met één korte link.
Op de route komt er één korte, sarcastische en afwisselende zin met zelfspot bij, passend bij de
voortgang en dezelfde ingestelde teamsnelheid als de finishberekening.
De laatste 5 km krijgen voorrang, daarna het laatste kwart, de eerste 20%,
een rustig of vlot tempo en de overige voortgang. Rustig is onder 9 km/u
voor de hele of 7 km/u voor de halve; vlot is vanaf 11 respectievelijk 9 km/u.
Dit beschrijft het ingestelde teamtempo, niet een gemeten momentane snelheid.
Er zijn per situatie zes varianten; dezelfde variant wordt niet twee keer
achter elkaar gekozen, ook niet na opnieuw openen. Buiten de route blijft
de tekst feitelijk, zonder een voortgangs- of temposlogan.
De GPS-positie bepaalt de afstanden, niet de simulatieklok. Buiten de route deelt
het bericht de hemelsbrede afstand vanaf de start naar het GPS-punt en van het
GPS-punt naar de finish, expliciet als hemelsbreed (geen berekende looproute).
Ook dan staat de verwachte finishtijd erbij, met de vermelding dat deze op de
hemelsbrede afstand is gebaseerd. Twee witregels verdelen het bericht in drie
alinea's: locatie met humor, afstand met finish en de aanmoediging met app-link.
Op de route wordt de finish geschat vanaf het echte deeltijdstip, ook voor de
wedstrijddag. Er staan geen testmeldingen in het bericht en er wordt geen afbeelding meegestuurd.
De hamburgerknop opent het menu in alle onderdelen. De **Home**-knop links opent
de startpagina om van onderdeel te wisselen. Bewaarde plannen blijven behouden.

Beide toepassingen gebruiken dezelfde compacte mobiele kop, knoppen en kaartlagen.
De home en het menu bevatten een gedeelde schuifbalk voor de verwachte teamsnelheid
(8–15 km/u, stappen van 0,1), getoond als tempo met snelheid, bijvoorbeeld
**5:53 /km (10,2 km/u)**. Op de home staan alleen de schuifbalk, het tempo en
**Finish ~HH:mm**. Is het tempo te laag voor een officiële limiet, dan staat er in
rood bijvoorbeeld **Te traag voor IJmuiden 12:30 · min. 6:54 /km (8,7 km/u)**. Vanaf de start
om 04:30 is nodig: 8,7 km/u voor IJmuiden na de overtocht (km 69,6, 12:30),
8,6 km/u voor Petten (km 103,2, 16:30) en 8,4 km/u voor de finish (20:00), zonder
wachttijd bij de boot. Tijdens het schuiven worden de schatting en de finishtijd
direct bijgewerkt. De gekozen snelheid blijft bewaard en wordt meegenomen naar
andere onderdelen. Als een supporter een ontvangen waarneming verwijdert, wordt
de teamsnelheid aangepast aan het gemiddelde tempo sinds de start volgens de
laatste waarneming, zodat alle onderdelen dezelfde positie tonen. Omdat
waarnemingen voorgaan op de schuifbalk, vraagt de app na het loslaten van de
snelheidsbalk of je de opgeslagen waarnemingen van de gekozen afstand wilt
**behouden** of **verwijderen**. Kies je behouden, dan vraagt de app dat deze
sessie niet opnieuw tot er een waarneming bij komt of verdwijnt.
De finishtijd rekent zonder stops, bootwachttijd of omwegen.
Vóór wedstrijddag staat op de home ook een schuifbalk **Simuleer HH:mm**
(04:30 tot de uiterste finish van 20:00, stappen van 5 minuten). Standaard staat
die op de huidige klok (**· nu**); **Nu** zet hem daarop terug. In één rij boven
de balk staan op hun tijdstip: het starticoon (starttijd en startplaats), zonsopgang
en zonsondergang, de tijdslimieten (stopwatch voor IJmuiden 12:30 en Petten
16:30) en een vlag voor de finish 20:00. Icoontjes die te dicht op elkaar vallen
schuiven iets uit elkaar. Een limiet kleurt rood als de gekozen teamsnelheid die niet haalt. Ernaast staan de
geschatte route-km en dichtstbijzijnde plaats bij dat tijdstip en de
teamsnelheid. Alle onderdelen rekenen met dit tijdstip. Een gekozen tijd gaat mee
bij het wisselen van onderdeel, maar wordt niet bewaard: herladen of opnieuw
openen begint altijd op de huidige tijd. Vanaf wedstrijddag verdwijnt de
balk en telt de echte klok (en GPS gaat in Onderweg altijd voor).
De hele/halve-keuze is voorlopig van de home verwijderd. De standaard is de hele
challenge; bestaande afstandskeuzes en afstandslinks blijven ondersteund. De
halve challenge start om 11:00 bij strandpaviljoen Sea You op de Noordpier in
Wijk aan Zee (route-km 69,0 van de hele; volgens de GPX nog circa 60,8 km, de
organisatie noemt 62 km). Alle onderdelen knippen de route daar af en tellen
vanaf km 0; knelpunten, notities en opgangen ten zuiden van Sea You vervallen,
de IJmuiden-limiet geldt niet, de tijdbalk loopt van 11:00 tot 20:00 en de
snelheid van 6 tot 15 km/u. Waarnemingen en wisselplannen worden per afstand bewaard.
De copyrightregel staat alleen op de home.
Plaats en status staan naast elkaar; lange plaatsnamen worden visueel ingekort
en blijven volledig beschikbaar in de puntdetails. De opgangkop toont alleen
de korte indicatie, zoals **Voldoende opties**; aantallen staan bij **Alle opgangen**
of in de details. De vrijgekomen hoogte gaat naar de kaart.
Beide onderdelen tonen **Finish ~HH:mm** bij de kaart: geschatte aankomst op basis
van de ingestelde starttijd en het teamtempo, zonder stops, bootwachttijd of omwegen.
Bij aankomst op een andere dag staat de datum erbij.
Het blok met de bewaarde wisselafspraak staat niet meer onder de kaart.
Het Onderweg-menu bevat alleen noodnummers, navigatie, het teamtempo en de
doneerlink. De oude blokken voor positie/simulatie, volgende wissel, instellingen
en wisselplan, strand vooruit, wissel kiezen, ontmoetingsplek en bronnen staan
niet meer in dit menu. De onderliggende planner blijft de kaart en opgangen voeden.

**Kaart** of **Luchtfoto** wordt lokaal onthouden en bij wisselen meegenomen.
Alle kaarten starten standaard met **Kaart**. De eerder bewaarde kaartstand
wordt eenmalig gereset naar de gewone kaart. Via de kaartlagenknop kun je
**Luchtfoto** kiezen; die keuze wordt daarna weer onthouden.
Iedere kaart heeft rechtsboven een knop met hoekpijlen: **Vergroot kaart** vult
het scherm, **Verklein kaart** herstelt de gewone weergave. Ook Escape sluit de
grote kaart. Dit werkt zonder de native fullscreen-API, ook op iPhone/iPad.
Bij openen of opnieuw richten staat de loper-markering linksonder, met maximaal
8 km route vooruit in beeld. Bij **Supporters** blijft de kaart bij het team;
jouw GPS-punt staat erop maar een verre eigen locatie dwingt niet tot uitzoomen.
Met het locatie-icoon centreer je desgewenst op jezelf.
Bij rechtstreeks geopende HTML-bestanden kan iedere pagina eigen browseropslag
hebben. Daarom wordt de kaartkeuze bij het wisselen kort via de URL overgedragen
en daarna uit de URL verwijderd. Onafhankelijk geopende tabs synchroniseren niet
automatisch. Op een website delen beide pagina's de voorkeuren binnen dezelfde
origin.

Er is geen knop meer om WCC op het startscherm te zetten; dat kan nog via de
browser zelf. Alle app-pagina's delen hetzelfde manifest en startschermicoon.
Installeren maakt de kaarttegels niet offline beschikbaar.

Na een nieuwe publicatie ververst de app zichzelf. `node sync-shell.cjs` geeft
alle drie de apps een build-versie (hash van de inhoud) en schrijft die naar
`version.json`. Online controleert de app dat bestand bij openen, bij terugkeer
naar de app en elke 5 minuten zonder cache. Bij een nieuwe versie herlaadt hij
één keer met `?v=<versie>`, zodat ook een gecachte startschermapp de nieuwe
versie krijgt. Hij wacht zolang je typt of een venster open hebt. Een lokaal
geopend bestand controleert niets.

De vormgeving sluit aan bij de [West Coast Challenge-website](https://www.westcoastchallenge.nl/):
donker inktkleurig, oranje accent, papierkleurige achtergrond, hoekige knoppen en
Archivo / Archivo Black / Oswald. Oranje heeft één betekenis: merk, hoofdactie of
huidige keuze. Je ziet het in de oranje lijn onder de kopbalk, gevulde gekozen
knoppen (rol, afstand, supporterweergave, huidig onderdeel in het menu), de
hoofdactie per scherm, de navigatie-icoontjes en de uitklappijltjes. De lettertypen zijn lokaal ingebouwd, inclusief
de SIL Open Font License, zodat de vormgeving zonder internet werkt.
Dit is een persoonlijke planner, niet de officiele evenementapp; foto's en logo's
van de site zijn niet overgenomen. Licht/donker volgt de browservoorkeur en kan
worden ingesteld met `?scoutTheme=light` of `?scoutTheme=dark`.

## Voor de supporter

De supporter-startpagina biedt één scherm **Supporters** met één kaart voor de
laatste ontvangen teamlocatie, de geschatte teampositie en jouw eigen locatie.
De bovenste app- en browsertitel bevatten geen plaatsnaam; ook bij de strijders
blijft de bovenste titel beperkt tot het onderdeel. De kop bij de supporterkaart
noemt de plaats van de laatste ontvangen locatie; één compacte regel
eronder toont het laatste tijdstip, afgelegde en resterende afstand en geschatte
finish. Die gegevens worden niet nog eens onder de kaart herhaald.
Alleen het nieuwste ontvangen punt staat op de kaart;
oudere punten blijven onzichtbaar bewaard voor de tempoberekening. Er is geen
zichtbare geschiedenis, verwijderknop per punt of gewone resetknop. Alleen bij
onleesbare opslag verschijnt onder Instellingen een herstelknop om die opslag te wissen.
Oude links met `wcc-view=me` of `wcc-view=they` openen hetzelfde gecombineerde scherm.
De kaart richt zich bij openen op het team op het huidige tijdstip. Jouw GPS-punt
wordt op dezelfde kaart gezet, zonder een verre locatie in de uitsnede te dwingen.
De supporterkaart is hoger: 60% van de schermhoogte, minimaal 420 en maximaal
640 pixels. Na het kiezen van tijd of plaats verschijnt geen losse melding
**Kaart bijgewerkt**; fouten blijven wel zichtbaar.
Zonder waarnemingen wordt de positie vanaf de starttijd en
het ingestelde tempo geschat, standaard 10 km/u. Tijdvelden gebruiken overal de
24-uursnotatie (`16:03`). Zonder ontvangen locatie noemt de kop de geschatte plaats
met `~`. De regel eronder toont dan het verwachte tijdstip, de afgelegde en
resterende afstand, de ingestelde snelheid en de verwachte finish. Die schatting
verandert mee met de ingestelde snelheid en het gekozen kijktijdstip.
Standaard zijn alleen parkeerplaatsen ingeschakeld.
Parkeren betreft autoparkeerplaatsen volgens OSM. Plekken met een bekend verbod voor
auto's, beperkte toegang (prive, klanten of vergunning), uitsluitend fiets- of
motorplaatsen en nul autoplekken worden niet aangeboden. Expliciete autotoegang
gaat voor algemenere toegangstags. Ontbrekende toegangstags in de ingebouwde gegevens bewijzen geen
actuele bereikbaarheid; controleer altijd de borden ter plaatse.
Tik op een parkeerplaats op de kaart of in de lijst en kies **Navigeer met auto
in Maps** in de kaartpopup. De Google Maps-link gebruikt autorijden en opent de
Maps-app als de telefoon die link met de app afhandelt, anders de browser.
Met `node fetch-supporter-data.cjs --parking-only` vernieuw je alleen de
autoparkeerplaatsen en hun OSM-toegangstags. Andere voorzieningen blijven
ongewijzigd; `parkingFetched` vermeldt de aparte ophaaldatum. Pas na een
volledige geslaagde ophaalronde worden de ingebouwde gegevens vervangen.
Oudere exports bevatten geen voertuigspecifieke toegangstags. Die records worden
op het OSM-type `parking` beoordeeld; verdere autotoegangschecks vereisen een
geslaagde vernieuwing.
Met **Waar kan ik ze zien?** kies je eerst uit verwachte loperposities
voor verschillende tijdstippen. **Andere tijd…** toont een minutenveld (0–180);
alleen **Anders… kies zelf een plaats** toont de plaatszoeker langs de route.
Daarna kun je meerdere soorten faciliteiten aanzetten. Het routedeel wordt
automatisch bepaald; de dialoog bevat geen routedeel- of openingstijdenfilter.
De lijst en kaart tonen alleen faciliteiten vanaf de gekozen verwachte loperspositie.
Per vast routedeel van 5 km worden maximaal drie suggesties gekozen, met minstens
1 km routeafstand ertussen. Binnen de gekozen filters krijgen autoparkeerplaatsen
voorrang; de selectie zoekt spreiding aan begin, eind en midden van het routedeel.
Voorbijgelopen suggesties verdwijnen zonder telkens een nabijgelegen alternatief
te promoveren. De kaart en lijst gebruiken dezelfde beperkte selectie.
Passagetijden bij die plekken gebruiken hetzelfde waargenomen tempo als de
teamschatting; zonder waarnemingen gebruiken ze het ingestelde tempo.
Bij een handmatig gekozen plaats worden plekken achter de huidige geschatte
loperspositie uitgesloten. Dit filter wordt met de schatting bijgewerkt.
De OSM-bronvermelding staat compact bij de kaart, niet in een aparte tekstbalk.
Na het ophalen van je GPS toont de kaart ook de verwachte
loperspositie, met de hemelsbrede afstand tussen jou en het team. De kop noemt
de dichtstbijzijnde plaats voor de laatste ontvangen teampositie, of de schatting
als er nog geen ontvangen punt is. De kaart toont je eigen
positie als **Jij bent hier** en de ontvangen locatie als **Laatste update**.
De geschatte loperspositie staat met een vraagteken op de kaart; vóór
de wedstrijddag gebruikt de voorspelling de huidige lokale kloktijd op de
wedstrijddag. Vóór de start staat de markering op de startpositie. Het is een
schatting, geen GPS-waarneming.
Vanaf het gekozen kijktijdstip staan iedere 30 minuten geschatte tijdlabels op
de route, tot en met een apart label bij de verwachte finish. Ze gebruiken
hetzelfde waargenomen tempo als de teamschatting, of het ingestelde tempo zonder
waarnemingen. Vóór de start begint deze tijdlijn bij de starttijd. Er staan geen
punten voorbij de finish en de kaart zoomt niet uit om alle tijdlabels te tonen;
verderop kijken kan door de kaart te verschuiven.

Waarnemingen worden op het dichtstbijzijnde punt van de GPX-route geprojecteerd,
in `wcc-route-observations-v1` lokaal opgeslagen. Na een
waarneming kan de actuele positie worden geschat met het tempo van het laatste
traject; met één waarneming gebruikt de app het gemiddelde sinds de start. De
schatting stopt bij de finish en verschijnt alleen nadat de waarnemingstijd is
verstreken.

**Supporters** toont voorzieningen, parkeerplaatsen en strandopgangen in het
gekozen routedeel. Bij het openen vraagt de browser om de actuele GPS-locatie; de
kaart blijft gericht op de verwachte teampositie. Het locatie-icoon naast
**Waar kan ik ze zien?** centreert de kaart desgewenst op jou. Zonder
waarnemingen wordt de verwachte positie berekend vanaf de starttijd en het
ingestelde tempo; met waarnemingen gebruikt de kaart de actuele teamschatting.
Routes naar parkeerplaatsen openen met de auto; strandopgangen openen te voet.
Strandopgangen binnen 100 meter van elkaar worden samengevoegd; de toegang die
het dichtst bij de route ligt blijft staan.

Waarnemingen blijven alleen in de lokale browser opgeslagen en synchroniseren
niet met andere supporters of apparaten. De eigen locatie wordt alleen opgehaald
na de toestemmingsvraag bij het openen van **Supporters** of na een tik op
het locatie-icoon **Mijn locatie**. Kies **Nu** onder **Waar kan ik ze zien?** om
terug te keren naar de teamschatting voor nu. Er is geen aparte knop **Bij het team**;
één korte regel onder de kaart toont de geschatte tijd/route-km en eventuele
hemelsbrede afstand tot jou, zonder extra alinea over de schattingsbasis.
Dit is geen automatische LiveTrack/Garmin-koppeling.

## Voor de fietser

1. De planner schat de locatie langs de GPX op basis van wedstrijddag, tijdstip en
   gemiddelde snelheid (standaard 10 km/u vanaf 04:30). Op de wedstrijddag wordt de
   huidige Nederlandse tijd vooraf ingevuld. Voor de wedstrijddag gebruikt de
   opstartsimulatie de huidige Nederlandse kloktijd alsof het al de wedstrijddag
   is. De planner opent direct met de kaart, een compacte plaats- en strandkop
   en mogelijke strandopgangen tot maximaal 10 km vooruit. Standaard zie je alleen
   de dichtstbijzijnde en een voorstel zo dicht mogelijk bij 5 km, met het totale
   aantal en een indicatie van de spreiding. Het voorstel respecteert de minimale
   beurt en resterende finishafstand van 4 km en sluit bekende fietsverboden uit.
   **Alle opgangen** klapt de volledige afstandsgesorteerde lijst en kaartpunten open.
   Opgangen liggen daarin minstens 300 route-meters uit elkaar; bij dichterbij
   gelegen varianten blijft de eerstvolgende over. De compacte voorstellen,
   aantallen en kaartpunten gebruiken dezelfde selectie. KNRM-posten blijven apart zichtbaar.
   Het kleine fietsicoon naast een opgang opent Google Maps in fietsmodus. Vóór
   wedstrijddag vertrekt de route vanaf onze geschatte positie op het parcours;
   vanaf 12 december 2026 laat de app het vertrekpunt weg, zodat Google Maps de
   live GPS van de telefoon gebruikt. Controleer de route door de
   duinen zelf: de kaartapp garandeert niet dat het strand wordt vermeden.
   Bij een bekend fietsverbod is het icoon uitgeschakeld.
   De kaart toont deze opgangen en het komende routevak; tik op een opgang om in
   te zoomen. Knelpunten en opganggegevens zijn dezelfde als in Voorbereiden.
   Uitgebreide knelpuntinformatie staat in Voorbereiden; Onderweg heeft geen
   aparte **Meer over**-knop.
   Groen betekent **Strand vermoedelijk goed**, niet dat de opgangen bevestigd zijn.
   Niet-groene routevakken zijn extra breed (18 pixels tegenover 7 pixels voor groen).
   Aan echte kleurgrenzen staan dunne zwarte horizontale stippellijntjes van circa
   1 cm (CSS-maat), die bij in- en uitzoomen even breed blijven.
   Ook Voorbereiden toont deze grenslijnen en bredere
   knelpunten. Onderweg staan ze niet op de kunstmatige afkapgrens van de komende 10 km.
   De vaste zware trajecten blijven ook buiten die 10 km breed en doorgetrokken
   gemarkeerd, met horizontale stippellijntjes aan begin en eind; er lopen geen
   stippen meer in de lengterichting over deze trajecten.
   De risicokleuren blijven behouden. Route-instructies zijn direct geformuleerd;
   de pop-ups bij zware trajecten tonen alleen traject, passagetijden en korte
   terreininformatie, zonder algemene controle-/afspraaktekst of bronregel.
   Vast mul strand is rood, controletrajecten/hoogwatermarge oranje en
   parcoursomleggingen blauw. Zonder getijgegevens wordt geen groene indicatie gegeven.
   Het menu toont alleen navigatie, noodnummers, teamtempo en de doneerlink;
   de oude uitgebreide plannerblokken zijn daar niet meer beschikbaar.
   De onderliggende **Simulatie-uitleg** bevat de gebruikte tijd, verstreken duur, snelheid,
   routekilometer en plaats. Bij 11:24 en 10 km/u vanaf 04:30
   is dat 6 uur 54 minuten onderweg en route-km 69. **Ander simulatiepunt** kiest
   een willekeurig routepunt, minstens 100 meter van de huidige plek, met de
   bijbehorende gesimuleerde tijd. Voor de starttijd blijft de positie op de
   start; na de berekende finish op de finish. De simulatie vraagt geen GPS
   en verandert geen bewaarde wisselafspraken.
   Pas het moment of tempo aan onder **Positie & simulatie > Geschatte plek op tijdstip**.
   **Gebruik GPS-locatie** vraagt op verzoek een eenmalige locatie op en selecteert
   het volgende wisselpunt. Locaties worden niet opgeslagen; een GPS-fix buiten de
   GPX-route of met te lage nauwkeurigheid wordt geweigerd.
   **Info vooruit** toont route-informatie vanaf de geselecteerde positie.
2. Kies een terugkeeropgang via zoeken of **Kies wissel op kaart**. Eventueel kun je
   vooraf een herkenbare naam of opgangnummer invullen. De beurt wordt gemeten
   vanaf deze afgesproken vertrekpositie, niet vanaf een eerdere geplande wissel:
   4-11 km langs de GPX. Een resterende laatste beurt moet ook minstens 4 km zijn;
   de finish zelf kan een ontmoetingspunt zijn.
3. De opgang voor de fietser en het dichtstbijzijnde ontmoetingspunt op de strandroute
   worden apart getoond. De gestippelde verbinding is geen berekend toegangspad.
   Controleer dat de opgang daadwerkelijk naar het ontmoetingspunt leidt.
4. **Deel met de loper** opent het deelmenu indien ondersteund. Anders wordt het
   zichtbare bericht geselecteerd om zelf te kopieren. Het bericht bevat naam,
   routekilometer, afgesproken loopafstand en afzonderlijke kaartlinks voor het
   strandpunt en de terugkeeropgang. Een gewijzigde afspraak moet opnieuw gedeeld worden.
5. **Fietsnavigatie (Google Maps)** opent de Google Maps-app als die beschikbaar is,
   anders de webversie in een apart tabblad. Vertrekpunt: vóór wedstrijddag onze
   geschatte positie, op wedstrijddag de live GPS van de telefoon;
   controleer of de route het slechte strand vermijdt.
6. Na kiezen van een doel blijft dat doel lokaal bewaard. De afgesproken loopafstand
   is vast; er wordt geen live loperpositie bijgehouden.
7. De lopende beurt en het doel worden lokaal bewaard en meegenomen in de
   JSON-export. **Beurt afsluiten** wist deze afspraak, niet het hele wisselplan.

De tijdspositie is een schatting langs de ingebouwde GPX op basis van een constant
gemiddeld tempo. Pauzes, wisselstops, KNRM-wachttijd en omwegen zijn niet meegerekend.
GPS is een afzonderlijke eenmalige meting na expliciete toestemming; coördinaten
worden niet opgeslagen of gedeeld. Controleer de kaart en de volgende wissel altijd
zelf. Wissels worden niet automatisch geregistreerd.

## Tijdlijn, omstandigheden en wedstrijdgids

- De tijdlijn start standaard op 12 december 2026 om 04:30 en rekent met 10 km/u.
  Pas datum, starttijd en gemiddelde snelheid aan; verwachte passage, aandachtspunten
  en finishklok worden direct bijgewerkt.
- De kaart markeert geschatte daglicht- en donkere routevakken en bevat
  aanklikbare route-aandachtspunten voor zand, getij, navigatie en veiligheid.
  De punten zijn bij benadering op de ingebouwde GPX geprojecteerd en verdwijnen
  waar een andere GPX te ver van de beschreven locatie loopt.
- De clinic noemt vijf KNRM-stations/verzorgingslocaties bij naam of functie
  (Hoek van Holland, Noordwijk, Wijk aan Zee, Petten en Den Helder) en noemt een
  KNRM-bootovertocht bij IJmuiden. De officiële [parcours-pagina](https://www.westcoastchallenge.nl/parcours)
  vermeldt twaalf KNRM-kuststations; de clinic-transcriptie zegt tien. Geen van
  beide somt ze allemaal op. De apps tonen daarom alleen de zes locaties die op
  de dag een rol hebben (start, verzorgingspost, overtocht, start halve, finish),
  met het officiële KNRM-logo (met toestemming) op elke kaart. De plaatsnaam
  verschijnt alleen bij mouseover of aantikken, niet als permanent kaartlabel.
  Voorbereiden toont Hoek van Holland, Noordwijk, Sea You en Petten als aparte
  kaartjes in routevolgorde; IJmuiden en Den Helder krijgen het icoon op hun
  bestaande knelpunt. Onderweg toont KNRM-posten binnen 10 km tussen de opgangen,
  met fietsnavigatie. Bij de halve vervallen de posten vóór Sea You.
- De officiële route en [tips](https://www.westcoastchallenge.nl/tips) noemen
  circa vijf kilometer zeer mul/zwaar zand bij Ter Heijde/Zandmotor en mul zand
  bij Camperduin/Hondsbossche Zeewering, ongeacht het getij. Vloed drukt deelnemers
  daarnaast op mulle stroken; de kaart vergelijkt de verwachte passage met de
  officiële hoog-/laagwatermomenten voor Hoek van Holland op 12 december:
  hoog 04:32 (+112 cm), laag 09:50 (-61 cm), hoog 16:48 (+129 cm). Tussen die
  drie meet-/voorspelpunten is de waterstand op de kaart slechts een benaderde
  curve, niet een actuele waterstand of lokale voorspelling voor de hele kust.
- De officiële [reglement-pagina](https://www.westcoastchallenge.nl/reglement)
  noemt limieten bij Velsen-Noord na de overtocht (12:30) en Petten (16:30).
  Deze zijn leidend boven afwijkende tijden uit de clinic-transcriptie.
- De verwachte passageklok is berekend op de actieve GPX; de officiële
  routemarkeringen kunnen op andere routekilometers vallen. Pauzes, wissels,
  overtochtwachttijd en omwegen zijn niet meegerekend. Vergelijk met de actuele
  route-instructie en gebruik de getij-/zandindicaties niet als veiligheidsadvies.
- De zonsopkomst en zonsondergang zijn astronomische benaderingen voor
  Amsterdamse lokale tijd. Schemering, bewolking, pauzes, wisselstops, bootwachttijd
  en omwegen zijn niet meegerekend.
- De doorzoekbare [wedstrijdgids](wedstrijdgids.html) is een eigen pagina, los van
  de kaartplanner. Deze bevat cut-offs, wisselregels, parcoursknelpunten, materiaal,
  verzorging, communicatie, noodsituaties en logistiek uit de clinic en officiële
  evenementinformatie.
- De genoemde getijden (hoogwater bij de start en mogelijk rond 18:00 bij
  Julianadorp) zijn mondelinge clinic-indicaties, geen live getijgegevens of
  officiële waarschuwingen. Controleer kort voor de wedstrijd de actuele
  getijdentabel, deelnemersbriefing en instructies van de organisatie.

## Strandknelpunten vooraf plannen

Open [strandknelpunten.html](strandknelpunten.html) voor een aparte centrale kaart
met acht bekende knelpunten en passages in routevolgorde, in dezelfde evenementstijl.
De pagina staat standaard in een compacte mobiele kolom (maximaal 480 px), ook
op desktop. Het hoofdbeeld toont kaart, geselecteerd knelpunt, lengte en een
stoplicht voor schaarste aan opgangen, met compacte tekst ernaast
(bijvoorbeeld **7 mogelijke opgangen in 5,0 km**).
Bij langere stukken staat **Minste:** voor het aantal in het minst voorziene venster.
**Details & opgangen** opent een dialoog
met een kort actieadvies en direct afgang A en opgang B, inclusief afstand
voor/na het knelpunt. Opgangenlijst, puntbewerking en **Meer uitleg & tijden**
blijven dicht totdat je ze opent; uitgebreide uitleg en dubbele meetblokken
staan niet meer standaard in beeld. **Toon dit punt** en
kaartkeuze sluiten de dialoog om de kaart te gebruiken.
De legenda, knoppen **Hele route** en **Geselecteerd stuk** en lijst met alle knelpunten zijn verwijderd;
**Vorige** en **Volgende** blijven beschikbaar.
De hamburger rechts opent het menu met uitklapbare instellingen in een dialoog;
wijzigingen blijven automatisch lokaal bewaard.
**Bronnen & uitleg** staat uitklapbaar in dezelfde dialoog, niet op het hoofdscherm.
De kop bevat geen subtitel of navigatielinks.
De gedeelde startpagina laat je kiezen tussen beide onderdelen zoals hierboven
beschreven, met de video van de loper subtiel achter de donkere achtergrond.
De video en het bestaande favicon zijn ingebouwd.
Na kiezen toont de kop **WCC - Voorbereiden** en wordt de bediening beschikbaar.
De naam van het geselecteerde knelpunt staat boven de kaart. Bij openen kiest
Voorbereiden op basis van de huidige Nederlandse kloktijd en het teamtempo het
knelpunt waarin je bent, of anders het eerstvolgende. Een link met de eenmalige
parameter `wcc-section` opent precies dat knelpunt. Voor de wedstrijddag wordt
die kloktijd gesimuleerd op de wedstrijddatum, net als in Onderweg.
Een compacte regel toont tijd, routekilometer en **In dit knelpunt** of de
afstand tot het volgende stuk. De kaart toont ook de geschatte positie; na de
finish blijft het finishstuk geselecteerd. **Vorige** en **Volgende** laten je
vrij bladeren; **Op huidig tijdstip** keert terug naar de automatische keuze.
Bewaarde toegangsafspraken en instellingen blijven behouden.
`sync-shell.cjs` synchroniseert ook de gedeelde `route-core` uit `index.html`
naar Voorbereiden, zodat beide toepassingen dezelfde tijdsberekening gebruiken.
Het kleine lagenicoon rechtsboven opent alleen **Kaart** en **Luchtfoto**.
De kaart wordt hoger op een hoger scherm. Hoverlabels breken lange tekst af en
blijven links uitgelijnd. **A** betekent strand af, **B** weer op; bij de
overtocht zijn dat naar/na de overtocht en bij het finishstuk is B de finish.
De betekenis staat ook onder de kaart en bij het punt zelf.
Een opvallend viziericoon met **Onze positie** rechts ernaast markeert
de tijdspositie. Onderweg gebruikt hetzelfde icoon. De popup en
positie-informatie onderscheiden de schatting van een aangevraagde GPS-meting.
Kilometerbolletjes zijn klein; het getal geeft de afstand vanaf de start in km aan.
Na een keuze sluit het lagenmenu automatisch.
Route, opgangen en zoom blijven daarbij behouden. De luchtfoto's komen uit
de openbare PDOK Actueel_ortho25-WMTS en vereisen internet, geen API-sleutel.
Het zijn luchtfoto's, geen live satellietbeelden of bewijs van actuele toegang.
De GPX, Leaflet, lettertypen en rekenkern zijn ingebouwd zoals in Onderweg.
Rood markeert structureel zwaar zand, oranje conditionele risico's en blauw verplichte
parcourspassages. Grijs is overige route, geen garantie voor goed of veilig strand.
Voorbereiden toont de hoogwaterreferentie voor Hoek van Holland op 12 december
2026: 04:32 en 16:48, geverifieerd op 29 november via het
[officiele parcours](https://www.westcoastchallenge.nl/parcours).
Een indicatief adviesvenster loopt vanaf elk hoogwater tot precies een uur erna.
Op basis van je starttijd en teamtempo worden de bijbehorende GPX-kilometers
getoond en oranje gestippeld op de kaart. Alleen het hoogwater dat bij de geplande
doorkomst van het geselecteerde strandstuk past wordt getoond: een golficoon
naast het opgangenbolletje, de relevante tijd en onder **Getij** een korte
routekilometerregel met **Toon op kaart**. De avondtijd staat dus niet bij de
Zandmotor wanneer je daar in de ochtend passeert.
De markering is een tijdsreferentie, geen vastgesteld slecht strand: op de dijk
of bij de overtocht geldt geen automatisch strand-omrijadvies.
Dit zijn geen lokale getijden voor de hele kust. Het uur is een planningsmarge,
geen garantie dat fietsen daarna kan; wind, strandbreedte en mul zand blijven
relevant. Voor andere datums worden ontbrekende getijgegevens expliciet gemeld.
Conditionele stukken zijn afhankelijk van omstandigheden; vaste routepassages
zijn voorgeschreven routes, zoals havenomlegging of overtocht.
Broncontrole: 28 november 2026. Geen live weer, lokale getijden of strandafsluitingen.

Per knelpunt staan reden, geschatte GPX-lengte, afgang A, terugkeer/hereniging B,
afstand waarmee je eerder van het strand afgaat, en indicatieve teamtijd tussen A
en B. Datum, starttijd, teamtempo, voorafmarge en fietstempo zijn instelbaar.
Per stuk wordt ook getoond of er opgangen tussen de knelpuntgrenzen bekend zijn.
De beschikbare OSM-trappen binnen 150 meter van de GPX worden als onbevestigde
kandidaten geteld. De uitgebreidere gegevens bevatten daarnaast wegen,
servicewegen, fietspaden, wandelpaden en trappen die de ingetekende strandgrens
passeren. Een pad dat alleen parallel aan het strand loopt, of volledig op het
strand ligt, levert niet automatisch een extra opgang op.
Strandgrenzen komen uit OSM `natural=beach`-vlakken en multipolygonen.
De uitbreiding bevat 263 afgeleide toegangen bij 32 strandvlakken langs de route,
opgehaald op 29 november 2026 via de openbare OSM-kaart-API.
Bij de geschatte Zandmotorzone zijn zes strandverbindingen gevonden, waaronder
[Verlengde Strandweg](https://www.openstreetmap.org/way/1522690873) rond GPX-km 6,55
en Slag Vlugtenburg. Verlengde Strandweg heeft geen expliciete OSM-fietsregel;
de beperking voor motorvoertuigen wordt niet als fietsverbod uitgelegd.
Alleen strandvlakken die de GPX kruist zijn meegenomen; ontbrekende strandgrenzen
en niet-ingetekende verbindingen blijven buiten deze onvolledige telling.
Deze geografisch afgeleide strandverbindingen en eigen bevestigde toegangen mogen
tot 1500 meter van de GPX liggen: de opgang ligt vaak aan de duinen terwijl de
GPX langs de waterlijn loopt. Punten binnen 50 meter tellen eenmaal; expliciete
strandverbindingen en fietsregels hebben voorrang op dubbele generieke trappen.
Ook toegangen te voet tellen mee; fietstoegang is geen eis voor deze telling.
Aanvullend zijn Strandslag 10 en 11 als onbevestigde loopopgangen ingebouwd.
De OSM-kaartgegevens zijn op 29 november 2026 opgehaald; de aansluitende voetwegen
hebben `bicycle=no`. Strandslag 11 ligt op de GPX ongeveer 85 meter voor de
geschatte havenzone. Deze opgang blijft dus buiten de telling **ertussen**, maar
wordt wel als speld voor het knelpunt getoond.
Bronnen: [Strandslag 10](https://www.openstreetmap.org/way/206865035),
[strandverbinding 10](https://www.openstreetmap.org/way/246695336),
[Strandslag 11](https://www.openstreetmap.org/way/7497346),
[strandverbinding 11](https://www.openstreetmap.org/way/246695338).
OSM-gegevens: OpenStreetMap-bijdragers, ODbL; openstelling en fiets aan de hand
meenemen zijn hiermee niet geverifieerd.
Een uitklapbare lijst toont namen en afstand vanaf het begin van het stuk, met
kaartlinks; kandidaten staan ook op de kaart.
De kaart gebruikt **F** (blauw) voor volgens OSM toegestane fietstoegang,
**L** voor `bicycle=no`, een op-/afgangsymbool met twee pijlen voor een onbekende
fietsregel en **O** (groen)
voor door jou bevestigde toegangen. Een F is geen actuele terreincontrole.
Klik op een speld voor een compact overzicht: **Knelpunt** (nummer en naam),
**Lengte** (km en duur bij de teamsnelheid), **Wij** (gedaan en nog te gaan in dit
knelpunt) en **Opgang** (ligging t.o.v. het knelpunt, routekilometer en afstand tot
onze positie). Daaronder één adviesregel (strand af, resterend mul zand of weer het
strand op) en
de grote knop **Route met fiets**, die
Google Maps in fietsmodus opent. Bij `bicycle=no` wordt dat **Route te voet**.
Het vertrekpunt is vóór wedstrijddag onze geschatte positie, op wedstrijddag de
live GPS van de telefoon (ook bij **Navigeer naar dit punt** voor A/B).
Controleer de opgang ter plekke; de route is geen toegangscontrole.
De korte toegangsstatus en OSM-bron blijven beschikbaar. A/B blijven aparte
markeringen voor de geplande afgang en terugkeer.
De kaart en lijst tonen tevens de dichtstbijzijnde bekende kandidaat voor en na
het knelpunt, maximaal 3 km buiten de grenzen. De pop-up vermeldt duidelijk
**voor**, **in** of **na** het stuk; alleen punten ertussen tellen voor het stoplicht.
De kaart zoomt zo dat ook deze omliggende kandidaten zichtbaar zijn.
"Geen bekend" betekent geen gegevens, niet dat er werkelijk geen strandopgangen
zijn: de ingebouwde dekking is onvolledig.
Het stoplicht achter de knelpuntnaam is rood bij nul bekende kandidaten, oranje
bij een, groen bij minstens twee. Bij lange knelpunten telt het minst bediende
schuivende venster van 5 km, zodat veel geclusterde opgangen geen leeg lang stuk
verbergen. Bij kortere knelpunten telt het hele stuk. Rood/oranje wordt extra
uitgelicht. Dit meet alleen beschikbaarheid in de gegevens, niet actuele veiligheid
of geverifieerde toegang; de kaartkleuren blijven het type terreinknelpunt aangeven.
De standaardpunten zijn onbevestigde OSM-strandverbindingen of trappen binnen 3 km van het gewenste punt,
of nadrukkelijk geschatte GPX-planpunten als er geen kandidaat is. Ze bewijzen geen
verbinding, openstelling of fietstoegang. Kies waar nodig een andere plek op de
kaart en geef een herkenbare naam; de afgang moet voor en de opgang na het knelpunt
liggen, binnen de routecorridor van 1500 meter.

Bevestig elke toegang pas na controle van de locatie en strandverbinding.
**Hier mag en kan ik ook fietsen** is een afzonderlijke bevestiging.
Deze optie is niet beschikbaar bij een ingebouwde OSM-kandidaat met `bicycle=no`.
Bij `foot=no` wordt geen loopnavigatie aangeboden; fietstoegang moet afzonderlijk
toegestaan en bevestigd zijn.
**Navigeer te voet** gebruikt Google Maps-loopnavigatie; **Navigeer naar dit punt**
gebruikt fietsnavigatie alleen bij bevestigde fietstoegang. Beide gebruiken
uitsluitend dat doel, zonder een fictieve doorgaande fietsroute
of vast vertrekpunt. Controleer de voorgestelde omweg daar zelf. A en B kunnen
afzonderlijk worden getoond; de puntnavigatie gaat van A naar B. Bij IJmuiden
zijn alleen kaartlocaties beschikbaar: de KNRM bepaalt aanlegplaats en overtocht.
Bij Den Helder is B de finish, niet opnieuw een strandopgang.
Eerder bewaarde bevestigingen behouden hun oude betekenis (inclusief fietstoegang);
nieuwe bevestigingen bewaren beide keuzes apart.

De werkelijke fietsomwegafstand en -tijd zijn onbekend totdat je een eigen gemeten
omwegafstand invult. De pagina rekent dan met het ingestelde fietstempo. GPX-afstand
tussen A en B is niet de afstand over fietspaden. Klokken en teamtijd houden geen
rekening met omwegen, pauzes, wissels en bootwachttijd. De loper blijft op het
voorgeschreven parcours. Af-/opgangen, bevestigingen, eigen omwegafstand en
instellingen worden apart van het wisselplan lokaal in de browser bewaard.

## Route en wisselplan

- Wissels worden berekend langs de GPX, standaard iedere 5 km. Iedere beurt
  moet 4-11 km zijn, ook na handmatig verplaatsen en inclusief de laatste etappe.
  Een te korte laatste etappe wordt samengevoegd met de vorige beurt als die
  samen maximaal 11 km is; anders wordt de laatste wissel vervroegd.
  Routes korter dan 4 km kunnen niet met deze beurtregels worden gepland.
  De finish is geen wissel.
- De startpositie wordt geschat vanuit het gekozen tijdstip en gemiddelde tempo;
  **Gebruik GPS-locatie** vervangt die schatting op verzoek door een eenmalige GPS-fix
  die op de GPX wordt geprojecteerd. Beide selecteren het eerstvolgende geplande
  wisselpunt. De tijdspositie is geen voorspelling van pauzes, wachttijd of omwegen.
- **Opties rond +5 km** toont tot 5 opgangen 4-11 km vooruit, de dichtst bij 5 km
  gemarkeerd; afstanden zijn langs de GPX, geen fietsroute. "Kies" zet de plek als wissel.
  Tijdens een lopende beurt telt ook de zelf gekozen terugkeerplek mee als deze
  binnen 100 m van de route ligt. Er wordt nooit stilzwijgend teruggevallen op
  een willekeurig ander routepunt. Buiten dit gebied is nog geen demo-opgang ingebouwd.
  De kaart toont **Wij**, de routekilometer, de huidige geplande beurt
  en de afstand tot de volgende wissel of finish. De volgende wissel wordt
  geselecteerd, zodat je daar naar strandopgangen kunt zoeken. Tijdens een lopende
  beurt blijft de afgesproken terugkeerplek geselecteerd.
- De stippelringen blijven altijd op 5, 10, 15 km enzovoort vanaf de start,
  onafhankelijk van de gekozen beurtlengte of verschoven wissels. Volle oranje
  rondjes tonen de geplande wissels met de daadwerkelijke kilometer vanaf de start,
  niet een volgnummer. **Legenda** in het menu legt beide soorten punten uit.
- Bij de positie staat de dichtstbijzijnde plaats en de afstand hemelsbreed.
  Dit werkt offline met ingebouwde Nederlandse plaatscoordinaten van
  [GeoNames](https://www.geonames.org/), onder
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
  De lijst is op 28 november 2026 gefilterd uit de
  [Nederlandse landexport](https://download.geonames.org/export/dump/NL.zip):
  alleen actuele bewoonde plaatsen (PPL, PPLA t/m PPLA5, PPLC), geen stadswijken,
  historische plaatsen of gemeenten. De afstand is tot het plaatsreferentiepunt,
  niet tot de bebouwingsgrens. De lijst dekt alleen Nederland.
- Selecteer een wissel en zoek binnen 100-2000 meter naar mogelijke toegangen.
- Benoemde strandtoegangen krijgen voorrang; algemene OSM-paden en trappen zijn
  nadrukkelijk onbevestigde kandidaten. De eerste 15 resultaten worden getoond.
- De getoonde locatie is de dichtstbijzijnde ingetekende vertex van een pad, niet
  noodzakelijk de strandopgang. Afstanden tot de toegang zijn hemelsbreed.
- Een gekozen kandidaat wordt op de route geprojecteerd. Latere gekozen wissels
  worden gewist, zodat de volgende beurten opnieuw vanaf die wissel worden berekend.
  Tijdens een lopende beurt kiest dit alleen de ontmoetingsafspraak; het globale
  wisselplan wordt dan niet gewijzigd.
- Met **Kies wissel op kaart** kun je ook zonder zoekdienst een locatie kiezen.
  Die locatie wordt op de GPX geprojecteerd en moet een beurt van 4-11 km opleveren,
  met minstens 4 km resterend tot de finish.
- De browser bewaart het plan per route lokaal. Download JSON als leesbare back-up
  met coordinaten, routekilometers en etappelengtes; import van plannen is nog niet aanwezig.
- Meerdere tracksegmenten worden geweigerd om fictieve verbindingsafstanden te voorkomen.

Kaarttegels komen van de PDOK BRT Achtergrondkaart (Kadaster, CC BY 4.0). Zoeken verstuurt alleen de geselecteerde locatie
en straal naar `https://overpass-api.de/api/interpreter`. Internet is nodig voor
de kaartachtergrond en zoeken, niet voor de ingebouwde route en afstandsberekening.
OSM-gegevens bewijzen geen strandverbinding, actuele openstelling of fietstoegang.
De openbare zoekdienst kan foutmeldingen geven of tijdelijk onbereikbaar zijn;
de pagina meldt dit expliciet. Handmatig kiezen blijft dan beschikbaar.
Controleer ook het actuele evenementparcours; GPX-afstand kan afwijken van de
officiele afstand door de ingetekende route, omwegen en GPS-punten.

Leaflet 1.9.4 (BSD-2-Clause) is ingebouwd in de HTML, inclusief licentietekst.
De Garmin-route is afkomstig uit `COURSE_525957993.gpx` (22 oktober 2026).

## Gedeelde interface onderhouden

De gemeenschappelijke logica en vormgeving staan in [wcc-shell.js](wcc-shell.js)
en [wcc-shell.css](wcc-shell.css). Voer na wijzigingen vanuit deze map
`node sync-shell.cjs` uit om de gedeelde HTML-pagina's bij te werken en
`supporter.html` opnieuw te bouwen. Het script bouwt de gedeelde bron en video in;
de HTML-bestanden blijven zelfstandig bruikbaar.
De `route-core` komt uit `index.html`; de `beach-core`, knelpuntbeschrijvingen en
extra opganggegevens komen uit `strandknelpunten.html`. Hetzelfde script neemt
die bronnen in beide pagina's op. Bewerk deze gedeelde blokken in hun bronpagina,
niet in de gesynchroniseerde kopie.

## Controle

Voer `node --test planner.test.cjs strandknelpunten.test.cjs wcc-shell.test.cjs` uit vanuit deze map voor de afstandsberekening,
interpolatie, verschoven wissels, 4-11 km-grenzen inclusief finish, positievoortgang,
de dichtstbijzijnde plaats, ontmoetingsafspraken, oorspronkelijke 5km-punten,
simulaties bij opgangen, tijdzonebewuste aankomsttijden, daglichtberekening en
ongeldige routegegevens. De strandknelpunttests controleren kandidaatselectie aan
de juiste kant van het knelpunt, handmatige toegangsgrenzen, lengte/tijdschattingen,
invoervalidatie en enkelpuntsnavigatie zonder fictieve fietsroute over het water.
Ook de exacte 10km-grens, afstandssortering na ontdubbelen en strandkleuren voor
knelpunten, hoogwatermarge, onbekend getij en finish worden gecontroleerd.
De gedeelde interfacetests controleren het wachten op een keuze, de rolschakelaar, overdracht van de kaartlaag en het
herstellen van voorkeuren zonder navigatielus.
