export type Artist = {
  id: string;
  name: string;
  genre: string;
  image: string;
  stage?: string;
  /** Local start time, "HH:MM" (24h) */
  start?: string;
  /** Local end time, "HH:MM" (24h) */
  end?: string;
};

export type Friend = {
  id: string;
  name: string;
  status: string;
  location: string;
  lat: number;
  lng: number;
  battery: number;
  image: string;
};

export type ChatMessage = {
  id: string;
  sender: string;
  text: string;
  mine: boolean;
  at: number;
};
