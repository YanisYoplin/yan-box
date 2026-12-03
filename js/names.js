'use strict';
/* ============================================================
   YAN BOX — names: given names from Earth's many naming traditions,
   mixed with each people's own invented names.
   Each family line in a world draws on two or three traditions.
   ============================================================ */
const REAL_NAMES = {
  american: {
    m: ['James', 'Michael', 'Robert', 'John', 'David', 'William', 'Richard', 'Joseph', 'Thomas', 'Charles', 'Christopher', 'Daniel', 'Matthew', 'Anthony', 'Mark', 'Steven', 'Andrew', 'Joshua', 'Kevin', 'Brian', 'Tyler', 'Jason', 'Ryan', 'Justin', 'Brandon', 'Eric', 'Austin', 'Cody', 'Dylan', 'Kyle', 'Logan', 'Hunter', 'Mason', 'Ethan', 'Noah', 'Liam', 'Jackson', 'Carter', 'Wyatt', 'Garrett', 'Travis', 'Dustin', 'Chase', 'Colton', 'Bryce', 'Hank', 'Earl', 'Dwayne', 'Marcus', 'Darnell', 'Tre', 'Jamal', 'DeShawn', 'Malik', 'Andre', 'Bobby', 'Billy', 'Jimmy', 'Chuck', 'Randy'],
    f: ['Mary', 'Patricia', 'Jennifer', 'Linda', 'Elizabeth', 'Barbara', 'Susan', 'Jessica', 'Sarah', 'Karen', 'Lisa', 'Nancy', 'Betty', 'Ashley', 'Amanda', 'Melissa', 'Stephanie', 'Rebecca', 'Laura', 'Emily', 'Megan', 'Brittany', 'Kayla', 'Taylor', 'Madison', 'Hannah', 'Abigail', 'Olivia', 'Emma', 'Ava', 'Sophia', 'Harper', 'Avery', 'Brooklyn', 'Savannah', 'Peyton', 'Kaylee', 'Destiny', 'Jasmine', 'Tiffany', 'Crystal', 'Amber', 'Heather', 'Dolly', 'Loretta', 'Peggy', 'Debbie', 'Tammy', 'Shonda', 'Aaliyah', 'Imani', 'Keisha', 'Tanisha', 'Bethany', 'Courtney']
  },
  english: { m: ['Oliver', 'George', 'Harry', 'Alfie', 'Arthur', 'Edward', 'Henry', 'Freddie', 'Archie', 'Reginald', 'Nigel', 'Clive', 'Rupert', 'Alistair', 'Percy', 'Graham'], f: ['Charlotte', 'Amelia', 'Isla', 'Poppy', 'Florence', 'Imogen', 'Beatrice', 'Matilda', 'Harriet', 'Daisy', 'Edith', 'Margaret', 'Gwendolyn', 'Philippa', 'Rosalind', 'Agatha'] },
  irish: { m: ['Liam', 'Sean', 'Conor', 'Patrick', 'Declan', 'Ciaran', 'Eoin', 'Niall', 'Padraig', 'Oisin', 'Cormac', 'Finn', 'Ronan', 'Brendan', 'Seamus', 'Tadhg'], f: ['Aoife', 'Siobhan', 'Niamh', 'Saoirse', 'Ciara', 'Roisin', 'Orla', 'Maeve', 'Grainne', 'Sinead', 'Clodagh', 'Aisling', 'Deirdre', 'Brigid', 'Eileen', 'Fionnuala'] },
  scottish: { m: ['Angus', 'Callum', 'Hamish', 'Duncan', 'Ewan', 'Fraser', 'Lachlan', 'Murdo', 'Alasdair', 'Ruaridh', 'Struan', 'Torquil'], f: ['Isla', 'Morag', 'Kirsty', 'Ailsa', 'Catriona', 'Elspeth', 'Fiona', 'Mhairi', 'Shona', 'Iona', 'Rhona', 'Eilidh'] },
  german: { m: ['Hans', 'Klaus', 'Lukas', 'Felix', 'Jonas', 'Maximilian', 'Friedrich', 'Wolfgang', 'Dieter', 'Jurgen', 'Matthias', 'Stefan', 'Otto', 'Gunther', 'Heinrich', 'Leon'], f: ['Greta', 'Hanna', 'Lena', 'Ingrid', 'Heidi', 'Liesel', 'Brigitte', 'Ursula', 'Annika', 'Frieda', 'Gisela', 'Mia', 'Katrin', 'Sabine', 'Hildegard', 'Johanna'] },
  french: { m: ['Jean', 'Pierre', 'Louis', 'Antoine', 'Hugo', 'Mathis', 'Julien', 'Baptiste', 'Etienne', 'Remy', 'Gaston', 'Lucien', 'Thibault', 'Olivier', 'Benoit', 'Theo'], f: ['Camille', 'Chloe', 'Manon', 'Juliette', 'Amelie', 'Margaux', 'Celine', 'Elodie', 'Brigitte', 'Colette', 'Genevieve', 'Lea', 'Odile', 'Sylvie', 'Noemie', 'Josephine'] },
  italian: { m: ['Marco', 'Giuseppe', 'Luca', 'Matteo', 'Alessandro', 'Lorenzo', 'Francesco', 'Giovanni', 'Salvatore', 'Vito', 'Enzo', 'Dario', 'Fabrizio', 'Paolo', 'Rocco', 'Stefano'], f: ['Giulia', 'Sofia', 'Chiara', 'Francesca', 'Alessia', 'Valentina', 'Martina', 'Lucia', 'Rosa', 'Bianca', 'Carlotta', 'Gianna', 'Serena', 'Paola', 'Ornella', 'Beatrice'] },
  spanish: { m: ['Alejandro', 'Diego', 'Javier', 'Carlos', 'Pablo', 'Mateo', 'Sergio', 'Alvaro', 'Ignacio', 'Rafael', 'Joaquin', 'Andres', 'Hugo', 'Iker', 'Gonzalo', 'Ramon'], f: ['Lucia', 'Maria', 'Carmen', 'Paula', 'Elena', 'Ines', 'Pilar', 'Rocio', 'Marta', 'Alba', 'Nerea', 'Esperanza', 'Dolores', 'Consuelo', 'Ximena', 'Paloma'] },
  mexican: { m: ['Jose', 'Juan', 'Luis', 'Miguel', 'Jesus', 'Santiago', 'Emiliano', 'Rodrigo', 'Eduardo', 'Fernando', 'Ricardo', 'Arturo', 'Hector', 'Ruben', 'Guadalupe', 'Octavio'], f: ['Guadalupe', 'Sofia', 'Valeria', 'Camila', 'Regina', 'Fernanda', 'Daniela', 'Mariana', 'Itzel', 'Frida', 'Yesenia', 'Araceli', 'Marisol', 'Lupita', 'Esmeralda', 'Rosario'] },
  brazilian: { m: ['Joao', 'Gabriel', 'Pedro', 'Rafael', 'Thiago', 'Bruno', 'Felipe', 'Caio', 'Vinicius', 'Leandro', 'Renato', 'Davi', 'Enzo', 'Rodrigo', 'Murilo', 'Gustavo'], f: ['Ana', 'Beatriz', 'Larissa', 'Fernanda', 'Leticia', 'Gabriela', 'Juliana', 'Mariana', 'Camila', 'Bruna', 'Thais', 'Isadora', 'Raissa', 'Luana', 'Yasmin', 'Valentina'] },
  nordic: { m: ['Erik', 'Lars', 'Bjorn', 'Sven', 'Anders', 'Magnus', 'Olaf', 'Leif', 'Nils', 'Gunnar', 'Ragnar', 'Axel', 'Henrik', 'Sigurd', 'Torvald', 'Jens'], f: ['Astrid', 'Ingrid', 'Freya', 'Sigrid', 'Liv', 'Solveig', 'Elsa', 'Linnea', 'Maja', 'Saga', 'Hedda', 'Kari', 'Ragnhild', 'Tove', 'Ylva', 'Dagny'] },
  russian: { m: ['Ivan', 'Dmitri', 'Sergei', 'Alexei', 'Nikolai', 'Mikhail', 'Vladimir', 'Yuri', 'Boris', 'Pavel', 'Andrei', 'Oleg', 'Igor', 'Grigori', 'Konstantin', 'Fyodor'], f: ['Anastasia', 'Natasha', 'Olga', 'Svetlana', 'Tatiana', 'Irina', 'Ekaterina', 'Ludmila', 'Yelena', 'Darya', 'Masha', 'Vera', 'Galina', 'Nadia', 'Polina', 'Ksenia'] },
  polish: { m: ['Piotr', 'Krzysztof', 'Tomasz', 'Pawel', 'Marcin', 'Jakub', 'Kacper', 'Wojciech', 'Zbigniew', 'Bartosz', 'Grzegorz', 'Szymon'], f: ['Agnieszka', 'Katarzyna', 'Malgorzata', 'Zofia', 'Ewa', 'Joanna', 'Magdalena', 'Wiktoria', 'Zuzanna', 'Halina', 'Bozena', 'Kinga'] },
  greek: { m: ['Nikos', 'Giorgos', 'Dimitris', 'Kostas', 'Yannis', 'Spyros', 'Stavros', 'Theodoros', 'Alexios', 'Christos', 'Vasilis', 'Achilleas'], f: ['Eleni', 'Sophia', 'Katerina', 'Maria', 'Despina', 'Athena', 'Penelope', 'Ioanna', 'Chrysa', 'Kalliope', 'Theodora', 'Xanthe'] },
  arabic: { m: ['Omar', 'Ahmed', 'Youssef', 'Khalid', 'Hassan', 'Tariq', 'Karim', 'Samir', 'Faisal', 'Rashid', 'Bilal', 'Hamza', 'Nabil', 'Zaid', 'Ibrahim', 'Mustafa'], f: ['Fatima', 'Aisha', 'Layla', 'Noor', 'Mariam', 'Yasmin', 'Salma', 'Huda', 'Amira', 'Rania', 'Zainab', 'Leila', 'Samira', 'Dalia', 'Hala', 'Farah'] },
  persian: { m: ['Darius', 'Cyrus', 'Arash', 'Babak', 'Kamran', 'Reza', 'Farhad', 'Kian', 'Omid', 'Siavash', 'Behrouz', 'Navid'], f: ['Shirin', 'Parisa', 'Roya', 'Nasrin', 'Mina', 'Golnaz', 'Azadeh', 'Shadi', 'Ladan', 'Setareh', 'Yasaman', 'Bahar'] },
  turkish: { m: ['Emre', 'Mehmet', 'Mustafa', 'Burak', 'Cem', 'Kerem', 'Murat', 'Ozan', 'Serkan', 'Tolga', 'Yusuf', 'Kaan'], f: ['Elif', 'Zeynep', 'Ayse', 'Defne', 'Ebru', 'Selin', 'Melis', 'Asli', 'Gulsen', 'Nilufer', 'Ece', 'Damla'] },
  indian: { m: ['Arjun', 'Rahul', 'Vikram', 'Rohan', 'Aditya', 'Sanjay', 'Raj', 'Amit', 'Karan', 'Dev', 'Ishaan', 'Nikhil', 'Pranav', 'Rajesh', 'Suresh', 'Anand'], f: ['Priya', 'Ananya', 'Divya', 'Kavya', 'Lakshmi', 'Meera', 'Neha', 'Pooja', 'Riya', 'Sita', 'Aarti', 'Deepika', 'Isha', 'Shreya', 'Radha', 'Anjali'] },
  chinese: { m: ['Wei', 'Jun', 'Hao', 'Lei', 'Ming', 'Jian', 'Tao', 'Yong', 'Bo', 'Chen', 'Zhi', 'Long', 'Feng', 'Qiang', 'Jie', 'Kai'], f: ['Mei', 'Li', 'Xiu', 'Ying', 'Lan', 'Hua', 'Jing', 'Fang', 'Ling', 'Yan', 'Xin', 'Ting', 'Qing', 'Yue', 'Na', 'Hui'] },
  japanese: { m: ['Haruto', 'Ren', 'Sota', 'Yuto', 'Hiroshi', 'Takeshi', 'Kenji', 'Daichi', 'Riku', 'Kaito', 'Shota', 'Ryota', 'Akira', 'Kazuki', 'Makoto', 'Taro'], f: ['Yui', 'Hina', 'Sakura', 'Aoi', 'Rin', 'Haruka', 'Yuki', 'Akiko', 'Emi', 'Keiko', 'Mio', 'Naomi', 'Sayuri', 'Tomoko', 'Mai', 'Hana'] },
  korean: { m: ['Min-jun', 'Seo-jun', 'Ji-ho', 'Hyun-woo', 'Joon', 'Sung-min', 'Dong-hyun', 'Jae-won', 'Tae-yang', 'Kyung-soo', 'Woo-jin', 'Ha-neul'], f: ['Seo-yeon', 'Ji-woo', 'Min-seo', 'Ha-eun', 'Soo-ah', 'Ye-jin', 'Eun-ji', 'Na-rae', 'Bo-ra', 'Hye-jin', 'Da-eun', 'Yu-na'] },
  vietnamese: { m: ['Minh', 'Tuan', 'Huy', 'Duc', 'Khoa', 'Long', 'Nam', 'Phong', 'Quang', 'Thanh', 'Vinh', 'Bao'], f: ['Linh', 'Mai', 'Lan', 'Huong', 'Thao', 'Ngoc', 'Trang', 'Phuong', 'Anh', 'Hoa', 'Thu', 'Vy'] },
  filipino: { m: ['Jose', 'Juan', 'Mark', 'Jericho', 'Paolo', 'Rommel', 'Bong', 'Jun', 'Dindo', 'Rafael', 'Nonoy', 'Marvin'], f: ['Maria', 'Angelica', 'Kristine', 'Mylene', 'Liza', 'Joy', 'Marites', 'Rowena', 'Grace', 'Princess', 'Divina', 'Cherry'] },
  nigerian: { m: ['Chinedu', 'Emeka', 'Oluwaseun', 'Tunde', 'Babajide', 'Ikenna', 'Obinna', 'Femi', 'Chukwuemeka', 'Adebayo', 'Kelechi', 'Musa', 'Ifeanyi', 'Segun', 'Uche', 'Yusuf'], f: ['Ngozi', 'Chiamaka', 'Folake', 'Adaeze', 'Funmilayo', 'Ifeoma', 'Yetunde', 'Amaka', 'Bisola', 'Chioma', 'Kemi', 'Nneka', 'Temitope', 'Zainab', 'Ebele', 'Ronke'] },
  ghanaian: { m: ['Kwame', 'Kofi', 'Kwabena', 'Kwaku', 'Yaw', 'Kojo', 'Kwasi', 'Fiifi', 'Nana', 'Ebo', 'Ato', 'Kweku'], f: ['Ama', 'Akosua', 'Abena', 'Adwoa', 'Yaa', 'Afua', 'Esi', 'Efua', 'Akua', 'Adjoa', 'Araba', 'Naa'] },
  swahili: { m: ['Juma', 'Baraka', 'Jabari', 'Omari', 'Hamisi', 'Rashidi', 'Tumaini', 'Zuberi', 'Bakari', 'Kito', 'Jelani', 'Amani'], f: ['Amani', 'Zawadi', 'Neema', 'Imani', 'Rehema', 'Pendo', 'Furaha', 'Baraka', 'Zuri', 'Halima', 'Nia', 'Mwajuma'] },
  ethiopian: { m: ['Abebe', 'Tesfaye', 'Dawit', 'Haile', 'Yohannes', 'Getachew', 'Bekele', 'Kebede', 'Solomon', 'Tewodros', 'Mesfin', 'Girma'], f: ['Almaz', 'Tigist', 'Hiwot', 'Selam', 'Meron', 'Bethlehem', 'Genet', 'Mekdes', 'Tsion', 'Hanna', 'Liya', 'Rahel'] },
  hawaiian: { m: ['Kai', 'Keoni', 'Makoa', 'Kalani', 'Ikaika', 'Koa', 'Nalu', 'Kekoa', 'Mana', 'Akoni'], f: ['Leilani', 'Malia', 'Kailani', 'Noelani', 'Moana', 'Nani', 'Kehau', 'Alana', 'Mahina', 'Pualani'] },
  native: { m: ['Ahiga', 'Chayton', 'Dakota', 'Hototo', 'Koda', 'Lonato', 'Mato', 'Nashoba', 'Takoda', 'Tahoma'], f: ['Aiyana', 'Chenoa', 'Halona', 'Kimi', 'Nayeli', 'Onawa', 'Sakari', 'Taini', 'Winona', 'Yazhi'] },
};
const CULTURES = Object.keys(REAL_NAMES);
// how names are made in this world: 'fantasy', 'mixed' (default) or 'earthly'
function nameStyle() { return (G && G.laws && G.laws.names) || 'mixed'; }
function lineCultures(L) {
  if (!L) return ['american'];
  if (!L.cultures) {
    // every family line favors American names a little, plus two other traditions of the world
    const c = new Set();
    if (chance(0.55)) c.add('american');
    while (c.size < 3) c.add(pick(CULTURES));
    L.cultures = [...c];
  }
  return L.cultures;
}
function personName(L, fem, lang) {
  const style = nameStyle();
  const earthly = style === 'earthly' ? 0.95 : style === 'mixed' ? 0.5 : 0;
  if (lang !== 'synth' && chance(earthly)) {
    const pool = REAL_NAMES[pick(lineCultures(L))];
    return pick(fem ? pool.f : pool.m);
  }
  return genName(lang, 'person');
}
