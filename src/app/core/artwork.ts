import { Service } from '@angular/core';
import { fold } from './discovery';
import { EventCategory } from './models';

export interface Photo {
  src: string;
  /** What the picture really shows. */
  shows: string;
  author: string;
  licence: string;
  licenceUrl: string;
  source: string;
}

/** Pictures of events. The backend has none. Replace the MOCK once EventSummary carries an image. */
@Service({ factory: () => new MockArtworkService() })
export abstract class ArtworkService {
  abstract photoFor(category: EventCategory, city: string | undefined): Photo | null;
  abstract all(): Photo[];
}

const commons = (
  file: string,
  shows: string,
  author: string,
  licence: 'BY 2.0' | 'BY 3.0' | 'BY-SA 2.0' | 'BY-SA 4.0',
  page: string,
): Photo => ({
  src: `photos/${file}.webp`,
  shows,
  author,
  licence: `CC ${licence}`,
  licenceUrl: `https://creativecommons.org/licenses/${licence.toLowerCase().replace(' ', '/')}/`,
  source: `https://commons.wikimedia.org/wiki/File:${page}`,
});

/** MOCK: free photos from Wikimedia Commons, chosen by category and city. Cropped to 4:3. */
const PHOTOS: Record<string, Photo> = {
  'CONCERT tanger': commons(
    'tanger-concert',
    'The Kasbah of Tangier',
    'Hiroki Ogawa',
    'BY 3.0',
    'Kasbah_Tanger.Morocco_-_panoramio.jpg',
  ),
  'FESTIVAL fes': commons(
    'fes-festival',
    'Bab Makina in Fès, lit for a show',
    'younes Berrada',
    'BY-SA 4.0',
    'F%C3%A8s_Bab_makina.jpg',
  ),
  'MATCH casablanca': commons(
    'casablanca-match',
    'Stade Mohammed V in Casablanca',
    'KSKB1935',
    'BY-SA 4.0',
    'Stade_Mohamed_V,_Casablanca.jpg',
  ),
  'THEATRE marrakech': commons(
    'marrakech-theatre',
    'The Théâtre Royal in Marrakech at night',
    'Yair Haklai',
    'BY-SA 4.0',
    'Th%C3%A9%C3%A2tre_Royal-Marrakech.jpg',
  ),
  'CONCERT rabat': commons(
    'rabat-concert',
    'The hall of the Théâtre Mohammed V in Rabat',
    'Hamdi Maroc',
    'BY-SA 4.0',
    'Tnm5-2.jpg',
  ),
  'AUTRE oujda': commons(
    'oujda-autre',
    'Tbourida riders at Sidi Yahya, Oujda',
    'Farajiibrahim',
    'BY-SA 4.0',
    'TBOURIDA_Festival_at_Sidi_Yahya_Oasis_2_-_Oujda_Morocco_by_Brahim_FARAJI.jpg',
  ),
  'FESTIVAL essaouira': commons(
    'essaouira-festival',
    'Musicians at the 15th Gnaoua festival in Essaouira',
    'Magharebia',
    'BY 2.0',
    'Le_festival_gnaoui_favorise_louverture_et_la_tol%C3%A9rance_(7851916574).jpg',
  ),
  'FESTIVAL marrakech': commons(
    'marrakech-festival',
    'Jemaa el-Fna in Marrakech at night',
    'procsilas',
    'BY 2.0',
    'Jemaa_el-Fnaa_at_night.jpg',
  ),
  'FESTIVAL meknes': commons(
    'meknes-festival',
    'Bab Mansour in Meknès',
    'Chris Martin',
    'BY-SA 2.0',
    'Bab_Mansour_Gate.jpg',
  ),
  'FESTIVAL khenifra': commons(
    'khenifra-festival',
    'An ahidous group from Aïn Fendel',
    'Dounia Benjelloun-Mezian',
    'BY-SA 4.0',
    'Ahidous_Ain_Fendel.png',
  ),
};

export class MockArtworkService extends ArtworkService {
  photoFor(category: EventCategory, city: string | undefined): Photo | null {
    return PHOTOS[`${category} ${fold(city ?? '')}`] ?? null;
  }

  all(): Photo[] {
    return Object.values(PHOTOS);
  }
}
