// level: 1(5~7단어) 2(8~9단어) 3(10~12단어)
// hints: [표현, 대략적인 소리, 설명]. 미국식 발음에서 흔히 나는 소리이며 녹음마다 조금 다를 수 있습니다.
// accept: 맞은 것으로 볼 다른 철자 { 정답단어: [다른 철자] }
window.SENTENCES = [
  { id: 2547203, level: 1, en: "I'm going to help you.", ko: "내가 도와줄게.", hints: [["going to", "고잉 투 / 거너", "to가 약해지고, 빠르면 gonna처럼 들려요"], ["help you", "헬퓨", "p와 you가 이어져요"]] },
  { id: 34867, level: 1, en: "Let's go to the beach.", ko: "바닷가에 가자.", hints: [["go to the", "고우 터 더", "to와 the가 짧고 약해져요"]] },
  { id: 25167, level: 1, en: "Do you know what happened?", ko: "무슨 일이 있었는지 알아?", hints: [["Do you", "드유 / 쥬", "짧게 붙어요"], ["what happened", "와래픈드", "h가 약해지면 what과 이어져요"]] },
  { id: 2033110, level: 1, en: "I want to see it again.", ko: "그걸 다시 보고 싶어.", hints: [["want to", "원트 투 / 워너", "t가 하나로 합쳐지거나 사라져요"], ["see it again", "씨이러겐", "it의 t가 ㄹ처럼 약해지며 이어져요"]] },
  { id: 2197942, level: 1, en: "Do you want to drink coffee?", ko: "커피 마실래?", hints: [["Do you want to", "드유 워너", "한 덩어리처럼 들려요"], ["drink", "쥬링크", "dr이 '쥬ㄹ'에 가까워요"]] },
  { id: 50410, level: 1, en: "Did you learn it from him?", ko: "그 사람한테 배웠어?", hints: [["Did you", "디쥬", "d와 y가 만나 '쥬'가 돼요"], ["learn it", "러닛", "n이 it으로 넘어가요"], ["from him", "프러밈", "him의 h가 약해질 수 있어요"]] },
  { id: 39986, level: 1, en: "Can you help me a little?", ko: "나 좀 도와줄 수 있어?", hints: [["Can you", "큰유 / 캐뉴", "can이 짧고 약해요"], ["a little", "얼리를", "t가 ㄹ처럼 들려요"]] },
  { id: 280280, level: 1, en: "Let me buy you a new one.", ko: "내가 새 걸로 하나 사줄게.", hints: [["Let me", "렘미", "t가 거의 사라져요"], ["you a", "유어", "a가 아주 짧게 붙어요"]] },
  { id: 3591639, level: 1, en: "That's what I was going to say.", ko: "내가 하려던 말이 그거야.", hints: [["what I was", "와라이워즈", "t가 ㄹ처럼 바뀌어 I와 이어져요"], ["going to", "고잉 투 / 거너", "to가 약해져요"]] },
  { id: 2610830, level: 1, en: "Why did you lie to me?", ko: "왜 나한테 거짓말했어?", hints: [["did you", "디쥬", "d와 y가 만나 '쥬'가 돼요"], ["lie to me", "라이 터 미", "to가 약해져요"]] },

  { id: 65899, level: 2, en: "Do you still get in touch with them?", ko: "아직도 그 사람들이랑 연락해?", hints: [["get in touch", "게린 터치", "t가 ㄹ처럼 바뀌어 in과 이어져요"], ["with them", "위덤", "th가 하나로 합쳐져요"]] },
  { id: 11066196, level: 2, en: "It's far better than it used to be.", ko: "예전보다 훨씬 나아.", hints: [["better", "베러", "t가 ㄹ처럼 들려요"], ["than it", "더닛", "than이 약해지며 이어져요"], ["used to", "유스터", "d가 사라지고 to가 약해져요"]] },
  { id: 40946, level: 2, en: "Would you like me to call a taxi?", ko: "택시 불러드릴까요?", hints: [["Would you", "우쥬", "d와 y가 만나 '쥬'가 돼요"], ["call a", "콜러", "l이 a로 넘어가요"]] },
  { id: 8366697, level: 2, en: "Could you loan me some money until payday?", ko: "월급날까지 돈 좀 빌려줄 수 있어?", hints: [["Could you", "쿠쥬", "d와 y가 만나 '쥬'가 돼요"], ["some money", "썸머니", "m이 하나로 합쳐져요"]] },
  { id: 433596, level: 2, en: "Could you please repeat what you just said?", ko: "방금 하신 말씀을 다시 해주시겠어요?", hints: [["Could you", "쿠쥬", "d와 y가 만나 '쥬'가 돼요"], ["what you", "와츄", "t와 y가 만나 '츄'가 돼요"], ["just said", "저쎄드", "just의 t가 사라져요"]] },
  { id: 8459621, level: 2, en: "Can you save one of those donuts for me?", ko: "그 도넛 하나만 남겨줄래?", accept: { donuts: ["doughnuts"] }, hints: [["one of those", "워너(브) 도우즈", "of가 아주 약해져요"], ["for me", "퍼 미", "for가 짧아져요"]] },
  { id: 3177970, level: 2, en: "I haven't been getting a lot of sleep lately.", ko: "요즘 잠을 많이 못 자고 있어.", hints: [["haven't been", "해븐 빈", "t가 거의 안 들려요"], ["getting a lot of", "게링 얼라러(브)", "t가 ㄹ처럼 바뀌고 of가 약해져요"]] },
  { id: 869466, level: 2, en: "I need to ask you for a little favor.", ko: "작은 부탁이 하나 있어.", accept: { favor: ["favour"] }, hints: [["need to", "니터", "d와 t가 합쳐지고 to가 약해져요"], ["for a little", "퍼러 리를", "for와 a가 이어지고 t가 ㄹ처럼 들려요"]] },
  { id: 6244040, level: 2, en: "You may use my computer if you want to.", ko: "원하면 내 컴퓨터 써도 돼.", hints: [["computer if", "컴퓨러리프", "t가 ㄹ처럼 바뀌고 if와 이어져요"], ["want to", "원트 투 / 워너", "t가 하나로 합쳐지거나 사라져요"]] },
  { id: 8462381, level: 2, en: "What would you do if that happened to you?", ko: "너한테 그런 일이 생기면 어떻게 할 거야?", hints: [["would you", "우쥬", "d와 y가 만나 '쥬'가 돼요"], ["that happened", "대래픈드", "h가 약해지면 that과 이어져요"], ["to you", "터 유", "to가 약해져요"]] },

  { id: 1650, level: 3, en: "I have to go shopping. I'll be back in an hour.", ko: "나 장 보러 가야 해. 한 시간 뒤에 올게.", hints: [["have to", "해프터", "v가 f처럼, to는 약하게 들려요"], ["I'll be", "아일비 / 얼비", "I'll이 아주 짧아요"], ["back in an hour", "배키너나워", "네 단어가 한 덩어리로 이어져요"]] },
  { id: 249070, level: 3, en: "We're going out for lunch. Why don't you come along?", ko: "우리 점심 먹으러 나가는데 같이 갈래?", hints: [["We're", "위어 / 워", "짧게 줄어요"], ["don't you", "돈츄", "t와 y가 만나 '츄'가 돼요"], ["come along", "커멀롱", "m이 along으로 넘어가요"]] },
  { id: 2301338, level: 3, en: "I can smell Mary's perfume. She must have been here earlier.", ko: "메리의 향수 냄새가 나. 아까 여기 있었던 게 분명해.", hints: [["can smell", "큰 스멜", "can이 짧고 약해요"], ["must have been", "머스터빈", "have가 'ㅓ브'나 'ㅓ'처럼 약해져요"]] },
  { id: 2034589, level: 3, en: "There's a movie I want to watch on TV tomorrow night.", ko: "내일 밤 TV에서 보고 싶은 영화가 있어.", hints: [["There's a", "데어저", "s가 a로 넘어가요"], ["want to watch", "워너 와치", "t가 합쳐지거나 사라져요"], ["watch on", "와천", "ch가 on으로 넘어가요"]] },
  { id: 7734559, level: 3, en: "I don't play the piano as often as I used to.", ko: "예전만큼 피아노를 자주 치지 않아.", hints: [["don't play", "돈 플레이", "t가 거의 안 들려요"], ["as often as I", "애조프너재자이", "s가 뒤 모음으로 계속 넘어가요"], ["used to", "유스터", "d가 사라져요"]] },
  { id: 408891, level: 3, en: "Do you have something that you want to say to me?", ko: "나한테 하고 싶은 말 있어?", hints: [["that you", "대츄 / 더츄", "t와 y가 만나 '츄'가 돼요"], ["want to say to me", "워너 쎄이 터 미", "to가 모두 약해져요"]] },
  { id: 3735019, level: 3, en: "Tom doesn't want to spend the rest of his life in prison.", ko: "톰은 남은 인생을 감옥에서 보내고 싶어 하지 않아.", hints: [["doesn't want to", "더즌 워너", "t가 거의 안 들려요"], ["rest of his", "레스터비즈", "of와 이어지고 his의 h가 약해져요"], ["life in", "라이핀", "f가 in으로 넘어가요"]] },
  { id: 9688156, level: 3, en: "We need to learn to live with what we have.", ko: "우리는 가진 것으로 살아가는 법을 배워야 해.", hints: [["need to", "니터", "d와 t가 합쳐져요"], ["learn to", "런 터", "to가 약해져요"], ["with what we", "위드 와뤼", "what의 t가 약해져요"]] },
  { id: 2640087, level: 3, en: "Let's buy something for you to wear to the party.", ko: "네가 파티에 입고 갈 옷을 사자.", hints: [["for you to", "퍼 유 터", "for와 to가 약해져요"], ["party", "파리", "t가 ㄹ처럼 들려요"]] },
  { id: 8177362, level: 3, en: "That's really all that I want to say to you.", ko: "너한테 하고 싶은 말은 정말 그게 다야.", hints: [["all that I", "올 더라이", "that이 약해지고 t가 ㄹ처럼 이어져요"], ["want to say to you", "워너 쎄이 터 유", "to가 모두 약해져요"]] },
];
