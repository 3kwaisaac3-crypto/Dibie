// Régions, départements et arrondissements du Cameroun (10, 58, 360), pour la
// saisie de l'école. Source : osidimbea.cm (totaux concordant avec Wikipédia),
// noms recoupés avec la liste des communes de impots.cm ; voir
// docs/superpowers/specs/2026-12-04-ecole-des-classes-design.md.

export const REGIONS = [
  {
    name: 'Adamaoua',
    departments: [
      { name: 'Djérem', districts: ['Ngaoundal', 'Tibati'] },
      { name: 'Faro-et-Déo', districts: ['Galim-Tignère', 'Kontcha', 'Mayo-Baléo', 'Tignère'] },
      { name: 'Mayo-Banyo', districts: ['Bankim', 'Banyo', 'Mayo-Darlé'] },
      { name: 'Mbéré', districts: ['Dir', 'Djohong', 'Meiganga', 'Ngaoui'] },
      { name: 'Vina', districts: ['Belel', 'Martap', 'Mbe', 'Nganha', 'Ngaoundéré 1er', 'Ngaoundéré 2e', 'Ngaoundéré 3e', 'Nyambaka'] }
    ]
  },
  {
    name: 'Centre',
    departments: [
      { name: 'Haute-Sanaga', districts: ['Bibey', 'Lembe-Yezoum', 'Mbandjock', 'Minta', 'Nanga-Eboko', 'Nkoteng', 'Nsem'] },
      { name: 'Lekié', districts: ['Batchenga', 'Ebebda', 'Elig-Mfomo', 'Evodoula', 'Lobo', 'Monatélé', 'Obala', 'Okola', 'Sa\'a'] },
      { name: 'Mbam-et-Inoubou', districts: ['Bafia', 'Bokito', 'Deuk', 'Kiiki', 'Kon-Yambetta', 'Makénéné', 'Ndikiniméki', 'Nitoukou', 'Ombessa'] },
      { name: 'Mbam-et-Kim', districts: ['Mbangassina', 'Ngambe-Tikar', 'Ngoro', 'Ntui', 'Yoko'] },
      { name: 'Mfoundi', districts: ['Yaoundé 1er', 'Yaoundé 2e', 'Yaoundé 3e', 'Yaoundé 4e', 'Yaoundé 5e', 'Yaoundé 6e', 'Yaoundé 7e'] },
      { name: 'Méfou-et-Afamba', districts: ['Afanloum', 'Assamba', 'Awaé', 'Edzendouan', 'Esse', 'Mfou', 'Nkolafamba', 'Soa'] },
      { name: 'Méfou-et-Akono', districts: ['Akono', 'Bikok', 'Mbankomo', 'Ngoumou'] },
      { name: 'Nyong-et-Kellé', districts: ['Biyouha', 'Bondjock', 'Bot-Makak', 'Dibang', 'Makak', 'Matomb', 'Messondo', 'Ngog-Mapubi', 'Nguibassal', 'Éséka'] },
      { name: 'Nyong-et-Mfoumou', districts: ['Akonolinga', 'Ayos', 'Endom', 'Mengang', 'Yakokombo'] },
      { name: 'Nyong-et-So\'o', districts: ['Akoeman', 'Dzeng', 'Mbalmayo', 'Menguémé', 'Ngomedzap', 'Nkol-Metet'] }
    ]
  },
  {
    name: 'Est',
    departments: [
      { name: 'Boumba-et-Ngoko', districts: ['Gari-Gombo', 'Moloundou', 'Salapoumbe', 'Yokadouma'] },
      { name: 'Haut-Nyong', districts: ['Abong-Mbang', 'Bebend', 'Dimako', 'Dja', 'Doumaintang', 'Doumé', 'Lomié', 'Mboma', 'Mbouanz', 'Messamena', 'Messok', 'Ngoyla', 'Nguélémendouka', 'Somalomo'] },
      { name: 'Kadey', districts: ['Batouri', 'Bombe', 'Kette', 'Mbang', 'Mbotoro', 'Ndem-Nam', 'Ndélélé'] },
      { name: 'Lom-et-Djérem', districts: ['Bertoua 1er', 'Bertoua 2e', 'Bélabo', 'Bétaré-Oya', 'Diang', 'Garoua-Boulaï', 'Mandjou', 'Ngoura'] }
    ]
  },
  {
    name: 'Extrême-Nord',
    departments: [
      { name: 'Diamaré', districts: ['Bogo', 'Dargala', 'Gazawa', 'Maroua 1er', 'Maroua 2e', 'Maroua 3e', 'Méri', 'Ndoukoula', 'Pétté'] },
      { name: 'Logone-et-Chari', districts: ['Blangoua', 'Darak', 'Fotokol', 'Goulfey', 'Hile-Halifa', 'Kousséri', 'Logone-Birni', 'Makary', 'Waza', 'Zina'] },
      { name: 'Mayo-Danay', districts: ['Datchéka', 'Gobo', 'Guéré', 'Kalfou', 'Kar-Hay', 'Kaï-Kaï', 'Maga', 'Tchatibali', 'Vele', 'Wina', 'Yagoua'] },
      { name: 'Mayo-Kani', districts: ['Guidiguis', 'Kaélé', 'Mindif', 'Moulvoudaye', 'Moutourwa', 'Porhi', 'Taibong'] },
      { name: 'Mayo-Sava', districts: ['Kolofata', 'Mora', 'Tokombéré'] },
      { name: 'Mayo-Tsanaga', districts: ['Bourrha', 'Hina', 'Koza', 'Mayo-Maskota', 'Mogode', 'Mokolo', 'Soulede-Roua'] }
    ]
  },
  {
    name: 'Littoral',
    departments: [
      { name: 'Moungo', districts: ['Bare-Bakem', 'Dibombari', 'Fiko', 'Loum', 'Manjo', 'Mbanga', 'Melong', 'Mombo', 'Njombé-Penja', 'Nkongsamba 1er', 'Nkongsamba 2e', 'Nkongsamba 3e', 'Nlonako'] },
      { name: 'Nkam', districts: ['Nkondjock', 'Nord-Makombe', 'Yabassi', 'Yingui'] },
      { name: 'Sanaga-Maritime', districts: ['Dibamba', 'Dizangué', 'Massock-Songloulou', 'Mouanko', 'Ndom', 'Ngambé', 'Ngwei', 'Nyanon', 'Pouma', 'Édéa 1er', 'Édéa 2e'] },
      { name: 'Wouri', districts: ['Douala 1er', 'Douala 2e', 'Douala 3e', 'Douala 4e', 'Douala 5e', 'Douala 6e (Manoka)'] }
    ]
  },
  {
    name: 'Nord',
    departments: [
      { name: 'Bénoué', districts: ['Bascheo', 'Bibémi', 'Dembo', 'Demsa', 'Garoua 1er', 'Garoua 2e', 'Garoua 3e', 'Lagdo', 'Mayo Hourna', 'Pitoa', 'Tcheboa', 'Touroua'] },
      { name: 'Faro', districts: ['Beka', 'Poli'] },
      { name: 'Mayo-Louti', districts: ['Figuil', 'Guider', 'Mayo-Oulo'] },
      { name: 'Mayo-Rey', districts: ['Madingring', 'Rey-Bouba', 'Tcholliré', 'Touboro'] }
    ]
  },
  {
    name: 'Nord-Ouest',
    departments: [
      { name: 'Boyo', districts: ['Belo', 'Bum', 'Fundong', 'Njinikom'] },
      { name: 'Bui', districts: ['Jakiri', 'Kumbo', 'Mbven', 'Nkum', 'Noni', 'Oku'] },
      { name: 'Donga-Mantung', districts: ['Ako', 'Misaje', 'Ndu', 'Nkambe', 'Nwa'] },
      { name: 'Menchum', districts: ['Fungom', 'Furu-Awa', 'Menchum Valley', 'Wum'] },
      { name: 'Mezam', districts: ['Bafut', 'Bali', 'Bamenda 1er', 'Bamenda 2e', 'Bamenda 3e', 'Santa', 'Tubah'] },
      { name: 'Momo', districts: ['Batibo', 'Mbengwi', 'Ngie', 'Njikwa', 'Widikum-Menka'] },
      { name: 'Ngo-Ketunjia', districts: ['Babessi', 'Balikumbat', 'Ndop'] }
    ]
  },
  {
    name: 'Ouest',
    departments: [
      { name: 'Bamboutos', districts: ['Babadjou', 'Batcham', 'Galim', 'Mbouda'] },
      { name: 'Haut-Nkam', districts: ['Bafang', 'Bakou', 'Bana', 'Bandja', 'Banka', 'Banwa', 'Kekem'] },
      { name: 'Hauts-Plateaux', districts: ['Baham', 'Bamendjou', 'Bangou', 'Batié'] },
      { name: 'Koung-Khi', districts: ['Bayangam', 'Djebem', 'Poumougne'] },
      { name: 'Menoua', districts: ['Dschang', 'Fokoué', 'Fongo Tongo', 'Nkong-Ni', 'Penka-Michel', 'Santchou'] },
      { name: 'Mifi', districts: ['Bafoussam 1er', 'Bafoussam 2e', 'Bafoussam 3e'] },
      { name: 'Ndé', districts: ['Bangangté', 'Bassamba', 'Bazou', 'Tonga'] },
      { name: 'Noun', districts: ['Bangourain', 'Foumban', 'Foumbot', 'Kouoptamo', 'Koutaba', 'Magba', 'Malantouen', 'Massangam', 'Njimom'] }
    ]
  },
  {
    name: 'Sud',
    departments: [
      { name: 'Dja-et-Lobo', districts: ['Bengbis', 'Djoum', 'Meyomessala', 'Meyomessi', 'Mintom', 'Oveng', 'Sangmélima', 'Zoétélé'] },
      { name: 'Mvila', districts: ['Biwong Bulu', 'Biwong-Bane', 'Ebolowa 1er', 'Ebolowa 2e', 'Efoulan', 'Mengong', 'Mvangan', 'Ngoulemakong'] },
      { name: 'Océan', districts: ['Akom II', 'Bipindi', 'Campo', 'Kribi 1er', 'Kribi 2e', 'Lokoundje', 'Lolodorf', 'Mvengue', 'Niété'] },
      { name: 'Vallée-du-Ntem', districts: ['Ambam', 'Kye Ossi', 'Ma\'an', 'Olamzé'] }
    ]
  },
  {
    name: 'Sud-Ouest',
    departments: [
      { name: 'Fako', districts: ['Buea', 'Limbe 1er', 'Limbe 2e', 'Limbe 3e', 'Muyuka', 'Tiko', 'West-Coast'] },
      { name: 'Koupé-Manengouba', districts: ['Bangem', 'Nguti', 'Tombel'] },
      { name: 'Lebialem', districts: ['Alou', 'Fontem', 'Wabane'] },
      { name: 'Manyu', districts: ['Akwaya', 'Eyumodjock', 'Mamfe', 'Upper-Bayang'] },
      { name: 'Meme', districts: ['Konye', 'Kumba 1er', 'Kumba 2e', 'Kumba 3e', 'Mbonge'] },
      { name: 'Ndian', districts: ['Bamusso', 'Dikome-Balue', 'Ekondo-Titi', 'Idabato', 'Isangele', 'Kombo-Abedimo', 'Kombo-Itindi', 'Mundemba', 'Toko'] }
    ]
  }
]

const departement = (region, department) =>
  REGIONS.find(r => r.name === region)?.departments.find(d => d.name === department)

export const departmentsOf = (region) => REGIONS.find(r => r.name === region)?.departments.map(d => d.name) ?? []

export const districtsOf = (region, department) => departement(region, department)?.districts ?? []
