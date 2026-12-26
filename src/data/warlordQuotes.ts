// Authentic Japanese historical battle cries (台詞) + English subtitles for Cut-Ins!
export const WARLORD_QUOTES: Record<string, { jp: string; en: string }> = {
  ao_nobunaga: { jp: '是非に及ばず！撃ち尽くせ！', en: 'It cannot be helped — open fire!' },
  ao_toshiie: { jp: '槍の又左、ここに見参！', en: 'Mataza of the Spear enters the fray!' },
  ao_ryoma: { jp: '日本の夜明けは近いぜよ！', en: 'The dawn of a new Japan is nigh!' },
  ao_sunce: { jp: '江東の小覇王に続けぇ！', en: 'Follow the Little Conqueror of Jiangdong!' },
  ao_mitsuhide: { jp: '敵は本能寺にあり！', en: 'The enemy awaits at Honnoji!' },
  ao_ranmaru: { jp: '殿をお守りいたします！', en: 'I shall protect my lord at all costs!' },

  hi_shingen: { jp: '疾きこと風の如く！侵略すること火の如く！', en: 'Swift as the wind, fierce as fire!' },
  hi_saigo: { jp: '敬天愛人、薩摩の魂を見せよ！', en: 'Show them the unyielding soul of Satsuma!' },
  hi_yukimura: { jp: '日本一の兵、真田左衛門佐幸村！', en: 'Sanada Yukimura — greatest warrior in Japan!' },
  hi_shinsaku: { jp: '面白きこともなき世を面白く！', en: 'Let us make this dull world thrilling!' },
  hi_kansuke: { jp: '啄木鳥の計、今こそ成れり！', en: 'The Woodpecker trap springs shut!' },
  hi_chiyome: { jp: '霧の向こうへ消えなさい…', en: 'Vanish into the shinobi mist...' },

  heki_hijikata: { jp: '局中法度に背く者は斬る！', en: 'Defy the Shinsengumi Code and fall!' },
  heki_tadakatsu: { jp: '蜻蛉切の前に敵はなし！', en: 'None stand before Tonbokiri!' },
  heki_okita: { jp: '僕の三段突き、見切れるかな？', en: 'Can you read my three-stage thrust?' },
  heki_ieyasu: { jp: '泰平の世は、この葵が築く！', en: 'Peace shall be forged beneath the Tokugawa crest!' },
  heki_hanzo: { jp: '伊賀の影、逃しはせぬ！', en: 'None escape the shadow of Iga!' },
  heki_saito: { jp: '悪・即・斬！牙突！', en: 'Slay evil instantly — Fang Thrust!' },

  gen_kenshin: { jp: '我は毘沙門天の化身なり！', en: 'I am the Avatar of Bishamonten!' },
  gen_lubu: { jp: '雑魚どもめ！天下無双を見せてやる！', en: 'Out of my way! Witness Unrivaled Might!' },
  gen_musashi: { jp: '二天一流、極意を見よ！', en: 'Behold the peak of Two Heavens as One!' },
  gen_benkei: { jp: 'この弁慶、一歩も引かぬ！', en: 'Benkei yields not a single step!' },
  gen_kanetsugu: { jp: '義と愛の雷、受けてみよ！', en: 'Feel the thunderbolt of justice and honor!' },
  gen_yoshitsune_page: { jp: '御曹司のため、この命捧げん！', en: 'For Lord Yoshitsune, I hold the line!' },

  shi_yoshimoto: { jp: '海道一の弓取り、雅に決めるぞ！', en: 'Supreme archer of the Tokaido — loose!' },
  shi_tomoe: { jp: '一騎当千の舞、とくとご覧あれ！', en: 'Witness the dance worth a thousand warriors!' },
  shi_yoshiteru: { jp: '剣豪将軍の太刀筋、受けられるか！', en: 'Can you withstand the Swordsman Shogun?' },
  shi_kiyomori: { jp: '平家にあらずんば人にあらず！', en: 'Glory eternal to the House of Taira!' },
  shi_seimei: { jp: '急々如律令！五芒星よ輝け！', en: 'By decree of the stars — Pentagram Seal!' },
  shi_yoichi: { jp: '南無八幡大菩薩…射抜く！', en: 'Guide my arrow straight to the fan!' },

  ko_guanyu: { jp: '青龍偃月刀に義あり！進め！', en: 'Forward under the Green Dragon Blade!' },
  ko_zhaoyun: { jp: '常山の趙子龍、推参！', en: 'Zhao Zilong of Changshan charges forth!' },
  ko_muneshige: { jp: '西国無双の雷切、受けてみよ！', en: 'Taste the Western Peerless Lightning Cutter!' },
  ko_zhugeliang: { jp: '八卦の陣、万全なり！', en: 'The Eight Trigrams Formation is complete!' },
  ko_sorin: { jp: '国崩しの砲火、轟け！', en: 'Let the Bungo cannons roar!' },
  ko_madai: { jp: '蜀の未来、私が守ります！', en: 'I will defend the future of Shu!' },
};

export function getWarlordQuote(cardId: string): { jp: string; en: string } {
  return (
    WARLORD_QUOTES[cardId] ?? {
      jp: 'いざ、尋常に勝負！',
      en: 'Forward — seize victory!',
    }
  );
}
