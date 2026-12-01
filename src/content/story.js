// «Үлгэр сонсоод дүр сонго» — үлгэрийн өгүүлбэрүүд ба асуултууд нэг энд.
// Өгүүлбэр бүр 8 үгээс богино. Асуулт бүр ЯГ НЭГ зөв хариулттай.

export const STORY = {
  sentences: [
    'Ойн захад бяцхан туулай амьдардаг байв.',
    'Нэг өдөр тэр гүүр дээр зараатай таарлаа.',
    'Зараа «Намайг гарахыг хүлээж өгөөч» гэж гуйв.',
    'Туулай замаа тавьж өгөв.',
  ],
  art: ['scene/forest'],
  ask: {
    prompt: 'Туулай хэнд зам тавьж өгсөн бэ?',
    answers: [
      { id: 'hedgehog', asset: 'art/hedgehog', label: 'Зараа', correct: true },
      { id: 'fox', asset: 'art/fox', label: 'Үнэг' },
      { id: 'bear', asset: 'art/bear', label: 'Бамбарууш' },
    ],
    success: 'Тийм ээ! Туулай зараанд зам тавьж өгсөн.',
    retry: 'Үлгэрийг дахин сонсоод хараарай.',
  },
  ending: {
    prompt: 'Туулай зараанд юу хийсэн бэ?',
    answers: [
      { id: 'kind', asset: 'art/handshake', label: 'Зам тавьж өгөв', correct: true },
      { id: 'run', asset: 'art/running', label: 'Зугтаж одов' },
    ],
    success: 'Зөв! Туулай замаа тавьж өглөө.',
    retry: 'Зараа гүүрээр гарах гэж байсан шүү.',
  },
};

export function storyText() {
  return STORY.sentences.join(' ');
}
