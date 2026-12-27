/* SPDX-License-Identifier: AGPL-3.0-only */
const list = (value: string) =>
    value
        .split(",")
        .map((word) => word.trim())
        .filter(Boolean);

export const WORDS: Record<"en" | "hu", string[]> = {
    en: list(`
        apple, banana, cherry, pizza, hamburger, ice cream, cake, cookie, sandwich, carrot, broccoli, pineapple, watermelon, donut, popcorn, cheese, egg, bread, coffee, tea,
        cat, dog, horse, cow, pig, sheep, chicken, duck, rabbit, mouse, elephant, giraffe, lion, tiger, monkey, zebra, kangaroo, penguin, owl, eagle, shark, whale, dolphin,
        octopus, crab, snail, spider, butterfly, bee, ant, snake, frog, turtle, crocodile, dinosaur, unicorn, dragon, bat, fox, wolf, bear, panda, koala, camel, deer,
        house, castle, tent, bridge, tower, lighthouse, church, school, hospital, castle gate, igloo, pyramid, windmill, skyscraper, garage, barn, fence, door, window, stairs,
        car, bus, train, airplane, helicopter, rocket, bicycle, motorcycle, boat, ship, submarine, tractor, truck, skateboard, scooter, taxi, ambulance, fire truck, balloon, parachute,
        sun, moon, star, cloud, rain, snow, rainbow, lightning, tornado, volcano, mountain, island, beach, river, waterfall, forest, desert, cave, ocean, planet,
        tree, flower, rose, cactus, mushroom, leaf, palm tree, grass, sunflower, pumpkin, apple tree, bush, seed, root, branch, acorn, clover, tulip, bamboo, vine,
        phone, computer, keyboard, mouse pad, television, camera, headphones, clock, watch, lamp, light bulb, battery, robot, magnet, microscope, telescope, calculator, printer, radio, remote,
        chair, table, bed, sofa, mirror, bathtub, toilet, toothbrush, umbrella, key, lock, scissors, hammer, saw, ladder, bucket, broom, candle, pillow, blanket,
        hat, glasses, shoe, sock, shirt, dress, crown, ring, necklace, backpack, wallet, glove, scarf, tie, belt, boot, bow tie, sunglasses, helmet, mask,
        guitar, piano, drum, violin, trumpet, microphone, ball, football, basketball, tennis, kite, puzzle, chess, dice, yo-yo, swing, slide, trophy, medal, gift,
        doctor, teacher, pirate, ninja, knight, wizard, witch, ghost, zombie, vampire, superhero, astronaut, clown, chef, farmer, police, firefighter, king, queen, mermaid,
        sleep, swim, run, jump, dance, sing, cry, laugh, cook, fish, climb, fly, read, write, paint, drive, ski, surf, sneeze, yawn,
        heart, smile, fire, ice, bone, skeleton, treasure, map, compass, anchor, flag, bomb, sword, shield, bow, arrow, cannon, coin, diamond, magic wand
    `),
    hu: list(`
        alma, banán, cseresznye, pizza, hamburger, fagylalt, torta, keksz, szendvics, répa, brokkoli, ananász, görögdinnye, fánk, pattogatott kukorica, sajt, tojás, kenyér, kávé, tea,
        lángos, gulyás, kifli, pogácsa, palacsinta, kolbász, paprika, hagyma, szőlő, körte, citrom, eper, málna, uborka, paradicsom, krumpli, leves, saláta, csoki, cukorka,
        macska, kutya, ló, tehén, malac, birka, tyúk, kacsa, nyúl, egér, elefánt, zsiráf, oroszlán, tigris, majom, zebra, kenguru, pingvin, bagoly, sas, cápa, bálna, delfin,
        polip, rák, csiga, pók, pillangó, méh, hangya, kígyó, béka, teknős, krokodil, dinoszaurusz, egyszarvú, sárkány, denevér, róka, farkas, medve, panda, koala, teve, szarvas, sün,
        ház, kastély, sátor, híd, torony, világítótorony, templom, iskola, kórház, iglu, piramis, szélmalom, felhőkarcoló, garázs, pajta, kerítés, ajtó, ablak, lépcső, kút,
        autó, busz, vonat, repülő, helikopter, rakéta, bicikli, motor, csónak, hajó, tengeralattjáró, traktor, kamion, gördeszka, roller, taxi, mentőautó, tűzoltóautó, léggömb, ejtőernyő, villamos,
        nap, hold, csillag, felhő, eső, hó, szivárvány, villám, tornádó, vulkán, hegy, sziget, strand, folyó, vízesés, erdő, sivatag, barlang, tenger, bolygó, Balaton,
        fa, virág, rózsa, kaktusz, gomba, levél, pálmafa, fű, napraforgó, tök, bokor, mag, gyökér, ág, makk, lóhere, tulipán, bambusz, szőlőtő, fenyőfa,
        telefon, számítógép, billentyűzet, televízió, fényképezőgép, fejhallgató, óra, karóra, lámpa, villanykörte, elem, robot, mágnes, mikroszkóp, távcső, számológép, nyomtató, rádió, távirányító,
        szék, asztal, ágy, kanapé, tükör, kád, vécé, fogkefe, esernyő, kulcs, lakat, olló, kalapács, fűrész, létra, vödör, seprű, gyertya, párna, takaró,
        kalap, szemüveg, cipő, zokni, ing, ruha, korona, gyűrű, nyaklánc, hátizsák, pénztárca, kesztyű, sál, nyakkendő, öv, csizma, csokornyakkendő, napszemüveg, sisak, maszk,
        gitár, zongora, dob, hegedű, trombita, mikrofon, labda, foci, kosárlabda, tenisz, sárkányrepülő, kirakós, sakk, dobókocka, jojó, hinta, csúszda, kupa, érem, ajándék,
        orvos, tanár, kalóz, nindzsa, lovag, varázsló, boszorkány, szellem, zombi, vámpír, szuperhős, űrhajós, bohóc, szakács, gazda, rendőr, tűzoltó, király, királynő, sellő,
        alszik, úszik, fut, ugrik, táncol, énekel, sír, nevet, főz, horgászik, mászik, repül, olvas, ír, fest, vezet, síel, szörfözik, tüsszent, ásít,
        szív, mosoly, tűz, jég, csont, csontváz, kincs, térkép, iránytű, horgony, zászló, bomba, kard, pajzs, íj, nyíl, ágyú, érme, gyémánt, varázspálca, hóember, mikulás
    `),
};
