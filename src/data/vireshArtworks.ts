export interface VireshArtwork {
  id: string;
  order: number;
  title: string;
  caption: string;
  src: string;
}

// Admin-only original drawings by Viresh — exact local paths, never cropped, filtered, or altered.
export const VIRESH_ARTWORKS: VireshArtwork[] = [
  {
    id: 'art-1',
    order: 1,
    title: 'Dw bruv i got you',
    caption: 'Drawn by Viresh',
    src: '/assets/aistudio/Dw_bruv_i_got_you_15ac087d.jpg',
  },
  {
    id: 'art-2',
    order: 2,
    title: 'Me and Nash Vibing',
    caption: 'Drawn by Viresh',
    src: '/assets/aistudio/me_and_nash_vibing_ef37dd3a.jpeg',
  },
  {
    id: 'art-3',
    order: 3,
    title: 'Boba Cornflakes',
    caption: 'Drawn by Viresh',
    src: '/assets/aistudio/Boba_Cornflakes_22.12.26_5e5114a3.jpeg',
  },
];

const BIRTHDAY_ART_CYCLE_KEY = 'velumiratio_birthday_art_cycle_v1';

/** Returns the next artwork index (0 -> 1 -> 2 -> 0...) and persists the cycle pointer. */
export function advanceBirthdayArtworkCycle(): VireshArtwork {
  let idx = 0;
  try {
    const raw = window.localStorage.getItem(BIRTHDAY_ART_CYCLE_KEY);
    if (raw !== null) {
      const parsed = Number.parseInt(raw, 10);
      if (Number.isFinite(parsed) && parsed >= 0) {
        idx = parsed % VIRESH_ARTWORKS.length;
      }
    }
    window.localStorage.setItem(
      BIRTHDAY_ART_CYCLE_KEY,
      String((idx + 1) % VIRESH_ARTWORKS.length)
    );
  } catch {
    // Ignore storage quota issues
  }
  return VIRESH_ARTWORKS[idx];
}
