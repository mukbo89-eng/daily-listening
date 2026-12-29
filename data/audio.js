// 문장 id -> 음성 파일. 다른 음성으로 바꾸려면 이 파일만 고치면 됩니다.
// 파일이 없으면 휴대폰의 읽어주기(TTS)를 씁니다.
window.audioFile = id => "audio/" + id + ".mp3";

// 설정 화면에 보이는 출처. 이용 조건이라 지우면 안 됩니다.
window.CREDITS = [
  { name: "DailyTalk", url: "https://github.com/keonlee9420/DailyTalk", by: "Keon Lee, Kyumin Park, Daeyoung Kim", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/", note: "앞뒤 빈 소리를 자르고 mp3로 바꿨어요." },
  { name: "Expresso", url: "https://speechbot.github.io/expresso/", by: "Meta AI", license: "CC BY-NC 4.0", licenseUrl: "https://creativecommons.org/licenses/by-nc/4.0/", note: "앞뒤 빈 소리를 자르고 mp3로 바꿨어요." },
  { name: "Tatoeba", url: "http://www.manythings.org/tatoeba", by: "CK", license: "CC BY-NC-ND 3.0", licenseUrl: "https://creativecommons.org/licenses/by-nc-nd/3.0/", note: "녹음은 원본 그대로예요. 문장은 CC BY 2.0 FR이에요." },
];
