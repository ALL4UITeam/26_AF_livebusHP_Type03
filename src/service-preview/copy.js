/**
 * 서비스별 설명 문구 — 문구만 바꾸려면 이 파일만 고치면 된다.
 * 키는 장면 이름 (final/app.js 의 LOOP 순서: LIVEBUS libus-1 · BMS bms-2 · BIT bit-3 · BIS bis-4).
 *   MAIN_COPY    메인(index.html) 파티클 섹션 — Figma 52:27 · 52:45 · 52:65 · 52:85 (2026-12-02 개정)
 *                LIVEBUS: 위 작은 글(eyebrow) + 제목 + 본문 + 핵심어(chips) / 나머지: 영문 이름(name, 줄마다) | 제목 + 본문
 *   SERVICE_COPY B안(b.html) 이 쓰는 이전 문구 (그대로 둠)
 */
export const MAIN_COPY = {
  'libus-1': {
    eyebrow: 'LIVEBUS SERVICE',
    title: '통합 버스 서비스',
    lines: ['버스의 움직임을 하나의 정보로 연결하고,', '운영부터 이용까지 필요한 정보를 전합니다.'],
    chips: ['AI', '초정밀측위', '도착정확도', '통합솔루션'],
  },
  'bms-2': {
    name: ['BUS', 'MANAGEMENT', 'SYSTEM'],
    title: '버스 운행·정보 관리 시스템',
    lines: ['버스의 위치와 운행 흐름을 한눈에 확인하고,', '안정적인 운행 관리를 지원합니다.'],
  },
  'bit-3': {
    name: ['BUS', 'INFORMATION', 'DISPLAY'],
    title: '정류장 도착안내 시스템',
    lines: ['다가오는 버스의 도착정보를', '정류장에서 쉽고 빠르게 확인합니다.'],
  },
  'bis-4': {
    name: ['BUS', 'INFORMATION', 'SYSTEM'],
    title: '차세대 버스정보시스템',
    lines: ['지금 버스가 어디에 있는지', '언제 도착하는지 확인합니다.'],
  },
};

export const SERVICE_COPY = {
  'libus-1': {
    title: 'LIVEBUS · 통합 버스 서비스',
    lines: ['버스의 움직임을 하나의 정보로 연결하고,', '운영부터 이용까지 필요한 정보를 전합니다.'],
  },
  'bms-2': {
    title: 'BMS · 버스운행관리',
    lines: ['버스의 위치와 운행 흐름을 한눈에 확인하고,', '안정적인 운행 관리를 지원합니다.'],
  },
  'bit-3': {
    title: 'BIT · 정류장 도착안내',
    lines: ['다가오는 버스의 도착정보를,', '정류장에서 쉽고 빠르게 확인합니다.'],
  },
  'bis-4': {
    title: 'BIS · 버스 위치·도착정보',
    lines: ['지금 버스가 어디에 있는지,', '언제 도착하는지 확인합니다.'],
  },
};
