'use strict';
/* ============================================================
   YAN BOX — lore: the words people think, say and remember.
   Tokens filled at runtime: {name} {lover} {rival} {friend} {city}
   {ruler} {realm} {hobby} {like} {dislike} {animal} {weapon} {drink}
   {pet} {dead} {kid} {enemy} {monster} {god} {job} {thing}
   ============================================================ */
const HOBBIES = ['whittling tiny boats', 'collecting interesting rocks', 'stargazing', 'writing bad poetry', 'brewing questionable ale', 'gossiping',
  'growing prize turnips', 'knife throwing', 'watching birds', 'yodeling', 'carving faces into vegetables', 'playing the bone flute', 'arguing about philosophy',
  'competitive napping', 'naming clouds', 'juggling', 'collecting other people\'s teeth', 'painting on walls', 'making cheese', 'telling tall tales',
  'arm wrestling', 'dancing badly', 'counting things', 'building tiny shrines', 'training a beetle', 'keeping a diary nobody may read', 'composing war songs',
  'baking pies', 'knitting hats for animals', 'predicting the weather (wrongly)'];
const LIKES = ['turnips', 'goats', 'rainy days', 'shiny rocks', 'honey', 'loud singing', 'quiet evenings', 'fresh bread', 'thunderstorms', 'cats', 'old songs',
  'the smell of pine', 'spicy stew', 'sunrises', 'gossip', 'campfires', 'deep water', 'mushrooms', 'mountains', 'birdsong', 'naps', 'shiny boots', 'mud',
  'cheese', 'snow', 'big hats', 'a good argument', 'the color orange', 'pickled eggs', 'bells'];
const DRINKS = ['ale', 'mead', 'cactus wine', 'swamp tea', 'goat milk', 'fermented berries', 'pine liquor', 'fizzy mushroom juice'];
const PET_NAMES = ['Biscuit', 'Mudface', 'Sir Hops', 'Stinky', 'Lord Waddles', 'Pebble', 'Grumble', 'Turnip', 'Captain', 'Noodle', 'Snorts', 'Duchess',
  'Bitey', 'Lumpy', 'Mister Whiskers', 'Gravy', 'Thunder', 'Little Doom', 'Muffin', 'The Baron'];
const DEMANDS = ['a statue of a goat', 'a second, larger statue of a goat', 'that nobody whistle on the fifth day', 'a moat around the latrine', 'gold-trimmed boots',
  'that all hats be tall', 'a holiday in their own honor', 'a fountain that flows with soup', 'a wall around the turnip patch', 'that the rain stop',
  'a portrait painted by a bear', 'silence during their naps', 'a tower taller than the next village\'s tower', 'that frogs be taxed'];

/* ---------- inner voice ---------- */
const THOUGHTS = {
  idle: [
    'Is it lunch yet? It feels like it should be lunch.', 'I wonder what {animal}s think about. Probably lunch too.', 'Somebody in {city} owes me a chicken. I just can\'t remember who.',
    'If I stand very still, maybe nobody will give me work.', 'I had a thought earlier. It was a good one. It\'s gone now.', 'The sky looks suspicious today.',
    'I should really fix my roof. Tomorrow. Next year. Eventually.', 'Do other villages have this many rocks?', 'Every day, more of the same dirt.',
    'One day they will write songs about me. Short ones. Possibly rude.', 'I bet the people in the next village think they\'re better than us.',
    'I could go for some {like} right now.', 'Who keeps stealing my good spoon?', 'Life is short. Naps should be long.',
  ],
  job: {
    gatherer: ['Berries. More berries. I have become berries.', 'If this mushroom kills me, tell them I died brave.', 'Nature provides. Mostly thorns, but still.'],
    farmer: ['Grow, little turnip. Grow big and make me proud.', 'The soil and I have an understanding. The soil does not respect it.', 'Rain tomorrow. Probably. Maybe. Please.', 'I talked to the crops again. They didn\'t answer. Rude.'],
    hunter: ['Tracks. Fresh ones. Or old ones. Tracks, definitely.', 'I am one with the forest. The forest is full of bugs.', 'Quiet... quiet... sneeze.'],
    fisher: ['The fish are mocking me. I can feel it.', 'Patience. The water is patient. I am wet.', 'One day I will catch the big one, and then nobody will believe me anyway.'],
    woodcutter: ['Sorry, tree. Nothing personal.', 'Chop. Chop. Existential dread. Chop.', 'My arms are now mostly splinters.'],
    miner: ['Deeper. Always deeper. Why deeper? Nobody ever says.', 'I heard something knocking down there. I knocked back. Mistake?', 'Rock. Rock. Rock. Ooh, a different rock.'],
    builder: ['Measure twice, cut once, swear three times.', 'This wall is crooked, but in a charming way.', 'If it falls down, it was the wind.'],
    warrior: ['Stand tall. Look fierce. Hope nothing happens.', 'My {weapon} and I are a team. It does most of the work.', 'Somebody attack us already, I\'m bored.', 'Is that a bandit? No, a bush. Stay alert, bush.'],
    scholar: ['If I read this book one more time, it will surely start making sense.', 'I have proven the sky is up. Peer review pending.', 'Knowledge is power. Power is heavy. My back hurts.'],
    priest: ['{god}, please send a sign. A small one is fine.', 'The sermon will be about patience. I will make it very long.', 'I am sure the gods are listening. They just never reply.'],
    merchant: ['Buy low, sell high, lie in between.', 'Everything has a price. Especially that goat.', 'I sold a rock today. To the person who gave me the rock.'],
    child: ['Why is the sky? Somebody tell me why the sky.', 'When I grow up I will be a dragon.', 'If I hide in the barrel nobody will make me do chores.', 'Grown-ups are weird and their knees make noises.'],
    elder: ['Back in my day, the hills were taller and the youth were quieter.', 'I have seen {n} winters. I liked maybe six of them.', 'My knees predict rain. My knees are always right.', 'Why does everyone keep asking me for wisdom? I just want soup.'],
    leader: ['Heavy is the head. Also my hat. Mostly the hat.', 'Everyone wants something from me. Mostly goats.', 'If I squint at {city}, it looks almost like an empire.', 'I should make a decree. About what? Anything. Hats.'],
    settler: ['New land, new life, same sore feet.', 'Is this the spot? This feels like the spot. No, the next spot.', 'Whoever said "just over that hill" is a liar.'],
    nomad: ['Walk, eat, walk, sleep. Civilization sounds exhausting.', 'Maybe we should settle down. Maybe tomorrow. Maybe never.'],
  },
  fight: ['Pointy end towards them. Pointy end towards them!', 'I am very brave. I am very brave. I am very scared.', 'For {realm}! And also so I don\'t die!', 'This is fine. Everything is on fire, but this is fine.', 'Hit them before they hit me. Simple. Terrifying.'],
  flee: ['RUN. Run now, think later.', 'I left the soup on! Also: monsters!', 'Nope. Nope nope nope.', 'Every person for themselves! Except my {pet}.'],
  march: ['Left foot. Right foot. Why are we going to war again?', 'They said it would be over by harvest. Which harvest?', 'I miss my bed. I miss {lover}. I miss my bed more.', 'Marching to {enemy}. I hope they are as bad at this as we are.'],
  siege: ['Those walls are tall. I am not.', 'Just one more push and the city is ours. Or theirs. Somebody\'s.'],
  sea: ['The sea is so big. I am so small. I am so sick.', 'Land! Was that land? No. A whale. Hello, whale.'],
  homeless: ['Nobody wants me. Fine. I\'ll want myself.', 'A tree is basically a roof if you believe hard enough.', 'Freedom tastes a lot like hunger.'],
  hungry: ['My stomach is writing angry letters.', 'I could eat a whole {animal}. Raw. Twice.', 'If the harvest doesn\'t come, I\'m eating the chief\'s hat.'],
  danger: ['Something is coming. I don\'t like something.', 'Lock the doors. Hide the goats. Hide me.'],
  monster: ['There is a {monster} nearby and I would like it to be elsewhere.', 'If the {monster} eats me, I hope it chokes.', 'I saw the {monster}. It saw me. We both agreed I should leave.'],
  love: ['{lover} smiled at me today. I will think about this for a week.', 'I would fight a bear for {lover}. A small bear.', '{lover} snores like a thunderstorm and I love them.', 'Should I write {lover} a poem? No. Remember last time.'],
  rival: ['{rival} thinks they\'re better than me. They are wrong. Mostly.', 'One day {rival} will step in something, and I\'ll be there.', 'I said good morning to {rival}. With menace.'],
  friend: ['{friend} and I are going to get into trouble later. Can\'t wait.', 'Good old {friend}. Owes me three coins.'],
  grief: ['I keep setting a bowl out for {dead}. Silly me.', '{dead} would have laughed at this.', 'The house is too quiet without {dead}.'],
  happy: ['Today is a good day. Something will ruin it, but not yet.', 'I feel amazing. Suspiciously amazing.', 'The sun is out, the soup is warm, and nobody is on fire.'],
  miserable: ['Everything is terrible and also my shoe has a hole.', 'Why do I even get up? Oh right, hunger.', 'If one more thing goes wrong, I\'m moving into the woods.', 'Even the {animal}s pity me.'],
  rich: ['I have more coins than sense. Wait, that came out wrong.', 'Gold is heavy. Wonderful, heavy, beautiful gold.'],
  poor: ['My pockets are empty. My dreams are emptier.', 'If I sell my hat, I can buy a slightly worse hat.'],
  rain: ['Wet. Everything wet. Even my thoughts are damp.', 'Rain is good for the crops and bad for my mood.'],
  night: ['Why do noises get louder at night?', 'Stars are just the sky\'s freckles. I\'m a poet.'],
  modern: ['My machine makes a noise. Is that good? Nobody knows.', 'Back when we had no lights, at least I couldn\'t see the mess.', 'I sent a message across the world in seconds. It said "hi".'],
  ancient: ['Fire is hot. I learned this the hard way. Again.', 'Someone said "the wheel" today. Sounds made up.'],
  plotting: ['Patience. The crown sits loosely on that fool\'s head.', 'Smile at the ruler. Nod. Count the guards.', 'Soon {realm} will have a ruler worth the name. Me.', 'Did that guard just look at me? Act natural. Whistle.'],
  ruler: ['Every decision I make is wise. Ask anyone. Actually, don\'t.', '{realm} needs a strong hand. Mine is a little sweaty.', 'They love me. Or fear me. Either is fine.'],
  hobby: ['Can\'t wait to get back to {hobby}.', 'Nobody appreciates {hobby} like I do.', 'I\'ve gotten really good at {hobby}. Nobody asked.'],
  likes: ['Ah, {like}. The one good thing in this world.', 'I would trade my sibling for some {like}. Maybe.'],
  dislikes: ['Ugh. {dislike}. Why is it always {dislike}?', 'If I see one more {dislike} I will scream.'],
  pet: ['{pet} is the only one who understands me.', 'Who\'s a good {pet}? {pet} is. Mostly. Not when chewing boots.'],
  plague: ['Everyone is coughing. I am also coughing. Wonderful.', 'If I don\'t touch anything, I can\'t catch anything. Right?'],
  trait: {
    mad: ['The trees are whispering again. They want the cheese.', 'I am the rightful ruler of all goats.', 'If I bark loudly enough, the moon will apologize.'],
    greedy: ['That coin looked lonely. I gave it a home. In my pocket.', 'Mine. Mine. That\'s mine too.'],
    bloodthirsty: ['Somebody look at me funny. Please.', 'I\'ve never met a problem I couldn\'t punch.'],
    cowardly: ['Was that a noise? I\'m leaving.', 'Bravery is just fear that hasn\'t run away yet. I run away first.'],
    paranoid: ['They\'re all in on it. Even the chickens.', 'Who moved my chair? WHO?'],
    pious: ['Thank you, {god}, for this soup and this suffering.', 'Every sneeze is a message from {god}.'],
    genius: ['I\'ve invented something brilliant. Now to figure out what it does.', 'Everyone around me is so slow. It\'s exhausting being me.'],
    wise: ['The wise person speaks little. So I\'ll stop thinking now.'],
    beloved: ['Three people waved at me today. It\'s a burden, being adored.'],
    lucky: ['Something good is about to happen. It usually does.'],
    unlucky: ['A bird pooped on me. A second bird. The same bird?'],
    charismatic: ['Smile, nod, and they\'ll follow you anywhere.'],
    ambitious: ['Chief today, ruler tomorrow, legend by the weekend.'],
    peaceful: ['Why fight when you could nap?'],
    brave: ['Danger? Good. I was getting soft.'],
    cruel: ['If they cry, they\'re learning.'],
  },
};
const GHOST_LINES = ['(Their story is over, but people in {city} still argue about them.)', '(Their name still comes up at the tavern, usually after the third {drink}.)', '(Somewhere, someone still has their spoon.)'];

/* ---------- life events ---------- */
const WEDDING_FLAVOR = ['The goat ate the flowers.', 'It rained, which everyone agreed was lucky.', '{friend} gave a speech nobody understood.', 'Half the village got food poisoning. Worth it.',
  'The ceremony was interrupted by a very loud frog.', 'Someone set the cake on fire. Twice.', 'They danced until the musicians collapsed.', 'The ruler sent a gift: one (1) turnip.'];
const RIVAL_REASONS = ['insulted their {hobby}', 'took their seat at the feast', 'fell for the same person', 'argued over who owned a goat', 'let their goat eat the other\'s turnips',
  'laughed at their hat', 'beat them at arm wrestling, then gloated', 'sang badly outside their window every night', 'borrowed a spoon and never gave it back', 'won the pie contest by cheating'];
const BRAWL_FLAVOR = ['over a spilled {drink}', 'in the middle of the market', 'during a funeral, of all places', 'after a heated debate about hats', 'with a chicken somehow involved'];
const ACCIDENTS = {
  miner: ['was buried in a small cave-in', 'cracked their skull on a low ceiling'], woodcutter: ['was clipped by a falling tree', 'had a nasty run-in with their own axe'],
  fisher: ['was dragged into the water by a stubborn fish', 'fell overboard during a storm'], hunter: ['was gored by an angry {animal}', 'fell out of a tree while stalking'],
  builder: ['fell off a roof', 'dropped a beam on their foot'], farmer: ['was kicked by an ornery {animal}', 'stepped on a rake. Then another rake.'],
  scholar: ['blew their eyebrows off in an experiment', 'was crushed by a falling bookshelf'], warrior: ['was wounded in a training accident'],
  any: ['slipped on the ice', 'ate a very wrong mushroom', 'fell down a well', 'was chased into a bramble bush by a goose'],
};
const ILLNESSES = ['the shivers', 'a terrible cough', 'swamp fever', 'the sniffles', 'a mysterious rash', 'brain fog', 'the wobbles', 'a case of the gloom'];
const BOOK_TITLES = ['On the Many Moods of Turnips', 'A Short History of Things That Bit Me', 'Why the Sky Is Up', 'Goats: A Warning', 'One Thousand Ways to Lose a Spoon',
  'The Art of Doing Nothing', 'Mud, and Other Earths', 'My Neighbor Is Wrong: Volume {n}', 'On the Nature of Soup', 'Letters to a Disappointing Nephew',
  'A Field Guide to Suspicious Clouds', 'Everything I Know About Dragons (Mostly Rumors)', 'Rulers I Have Outlived', 'How to Fall Off Things Gracefully'];
const INVENTIONS = ['a spoon with two ends', 'a hat with a hat on it', 'a self-stirring pot (it did not stir)', 'shoes for goats', 'a ladder that only goes down', 'a waterproof sieve', 'a very loud whistle', 'a chair with nine legs'];
const DREAMS = ['a giant turnip speaking in riddles', 'their teeth falling out and running away', 'the sky cracking open like an egg', '{god} riding a goat', 'an endless staircase made of bread', 'a world where nobody needs to farm'];
const MISCHIEF = ['Painted the chief\'s goat blue.', 'Hid every spoon in {city} under a single rock.', 'Got stuck in a chimney for half a day.', 'Convinced the other children that frogs are tiny kings.',
  'Started a war with the neighbor kids using only mud.', 'Climbed the tallest tree in {city} and announced themselves ruler of it.', 'Tried to tame a {animal}. The {animal} won.', 'Said their first word: "no".'];
const FESTIVALS = ['the Festival of the Long Night', 'the Turnip Fair', 'the Feast of Fools', 'the Moon Dance', 'the Goat Parade', 'the First Harvest', 'the Day of Loud Drums', 'the Mud Games'];
const FESTIVAL_FLAVOR = ['Danced until dawn at {fest}.', 'Lost a drinking contest at {fest} to a grandmother.', 'Won a ribbon at {fest} for the ugliest vegetable.', 'Fell asleep in the punch bowl at {fest}.', 'Sang a song at {fest}. People clapped, mostly so it would end.'];
const HAUNTINGS = ['Swears {dead}\'s ghost hid their boots.', 'Heard {dead} humming in the empty house.', 'Left soup out for {dead}\'s ghost. The soup was gone by morning. (It was the dog.)'];

/* ---------- artifacts ---------- */
const ART_TYPES = ['ring', 'crown', 'ladle', 'chair', 'axe', 'sword', 'flute', 'drum', 'amulet', 'cup', 'helm', 'shield', 'statue', 'bowl', 'comb', 'spear', 'scepter', 'lantern', 'mirror', 'spoon'];
const ART_MATS = [
  ['flint', 'bone', 'oak', 'antler', 'river clay'], ['clay', 'bone', 'woven reed', 'fired stone'], ['bronze', 'copper', 'lapis', 'carved jade'],
  ['iron', 'bronze', 'silver', 'obsidian'], ['marble', 'silver', 'gold', 'ivory'], ['steel', 'gold', 'silver', 'stained glass'], ['gilded steel', 'porcelain', 'gold', 'crystal'],
  ['cast iron', 'brass', 'glass'], ['chrome', 'brass', 'polished steel'], ['titanium', 'ceramic', 'uranium glass'], ['carbon fiber', 'gallium', 'smart glass'],
  ['star-metal', 'meteoric iron', 'living crystal'], ['woven light', 'void glass', 'singing crystal']];
const ART_ADJ = ['Weeping', 'Silent', 'Hungry', 'Patient', 'Grinning', 'Last', 'Endless', 'Sleepless', 'Burning', 'Humble', 'Shining', 'Crooked', 'Merciful', 'Thunderous', 'Lonely', 'Laughing', 'Ominous', 'Ridiculous'];
const ART_DECOR = ['decorated with an image of {lover} and a goat', 'engraved with the siege of {city}', 'studded with tiny {mat2} stars', 'that hums when nobody is looking',
  'covered in scenes of {maker} defeating a {animal}', 'bearing a menacing spike that serves no purpose', 'carved with the names of every ruler of {realm}', 'that is always slightly warm',
  'shaped like a sleeping {animal}', 'with an inscription that reads "do not lick"', 'that smells faintly of {like}', 'wrapped in a band of {mat2}'];

/* ---------- realm voice ---------- */
const MOTTOS = ['We endure.', 'The soil remembers.', 'Stone before blood.', 'First to rise, last to kneel.', 'By the river, for the river.', 'No goat left behind.',
  'Strength in the tribe.', 'We were here first.', 'Wisdom, then war.', 'The hill is ours.', 'Let them come.', 'Bread and iron.', 'Under one sky.', 'Never twice the same mistake.'];
const NICK = {
  slayer: ['Ironhand', 'the Red', 'Bonebreaker', 'the Butcher', 'Many-Scars'], monster: ['Dragonsbane', 'Beastbreaker', 'the Monster-Hunter'],
  maker: ['the Maker', 'Goldfinger', 'the Inspired'], kids: ['Many-Children', 'the Fruitful'], old: ['the Ancient', 'the Undying', 'Greybeard'],
  traitor: ['the Usurper', 'Kingslayer', 'the Viper'], informer: ['the Informer', 'Silvertongue', 'the Rat'], wed: ['Many-Wed', 'the Heartbreaker'],
  survivor: ['the Unkillable', 'Lucky', 'the Stubborn'], thief: ['the Light-Fingered', 'Quickhands'], hermit: ['the Hermit', 'the Strange'], hero: ['the Brave', 'the Bold'],
  mad: ['the Mad', 'Moonstruck'], scholar: ['the Wise', 'the Learned'], fool: ['the Fool', 'the Unlucky']
};
const SKILL_NAMES = ['Fumbling', 'Learning', 'Capable', 'Seasoned', 'Expert', 'Master', 'Legendary'];
const SKILL_XP = [0, 2, 5, 10, 18, 30, 48];
