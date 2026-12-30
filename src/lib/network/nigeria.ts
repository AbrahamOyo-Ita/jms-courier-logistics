/**
 * The capital of every state and the FCT. JMS delivers to every state in Nigeria (client,
 * 29 Dec 2026), so the live map shows one place for each, whether or not it can be booked
 * online yet. States with a bookable city use that city instead.
 */
export const capitalId = (name: string) => name.toLowerCase().replace(/[^a-z]+/g, "-");

export type StateCapital = { iso: string; state: string; name: string; lat: number; lng: number };

export const STATE_CAPITALS: readonly StateCapital[] = [
  { iso: "NG-AB", state: "Abia", name: "Umuahia", lat: 5.53, lng: 7.49 },
  { iso: "NG-AD", state: "Adamawa", name: "Yola", lat: 9.21, lng: 12.48 },
  { iso: "NG-AK", state: "Akwa Ibom", name: "Uyo", lat: 5.04, lng: 7.91 },
  { iso: "NG-AN", state: "Anambra", name: "Awka", lat: 6.21, lng: 7.07 },
  { iso: "NG-BA", state: "Bauchi", name: "Bauchi", lat: 10.31, lng: 9.84 },
  { iso: "NG-BY", state: "Bayelsa", name: "Yenagoa", lat: 4.93, lng: 6.27 },
  { iso: "NG-BE", state: "Benue", name: "Makurdi", lat: 7.73, lng: 8.54 },
  { iso: "NG-BO", state: "Borno", name: "Maiduguri", lat: 11.85, lng: 13.16 },
  { iso: "NG-CR", state: "Cross River", name: "Calabar", lat: 4.96, lng: 8.33 },
  { iso: "NG-DE", state: "Delta", name: "Asaba", lat: 6.2, lng: 6.73 },
  { iso: "NG-EB", state: "Ebonyi", name: "Abakaliki", lat: 6.32, lng: 8.11 },
  { iso: "NG-ED", state: "Edo", name: "Benin City", lat: 6.34, lng: 5.62 },
  { iso: "NG-EK", state: "Ekiti", name: "Ado-Ekiti", lat: 7.62, lng: 5.22 },
  { iso: "NG-EN", state: "Enugu", name: "Enugu", lat: 6.45, lng: 7.5 },
  { iso: "NG-FC", state: "Federal Capital Territory", name: "Abuja", lat: 9.06, lng: 7.49 },
  { iso: "NG-GO", state: "Gombe", name: "Gombe", lat: 10.29, lng: 11.17 },
  { iso: "NG-IM", state: "Imo", name: "Owerri", lat: 5.48, lng: 7.03 },
  { iso: "NG-JI", state: "Jigawa", name: "Dutse", lat: 11.76, lng: 9.34 },
  { iso: "NG-KD", state: "Kaduna", name: "Kaduna", lat: 10.52, lng: 7.44 },
  { iso: "NG-KN", state: "Kano", name: "Kano", lat: 12.0, lng: 8.52 },
  { iso: "NG-KT", state: "Katsina", name: "Katsina", lat: 12.99, lng: 7.6 },
  { iso: "NG-KE", state: "Kebbi", name: "Birnin Kebbi", lat: 12.45, lng: 4.2 },
  { iso: "NG-KO", state: "Kogi", name: "Lokoja", lat: 7.8, lng: 6.74 },
  { iso: "NG-KW", state: "Kwara", name: "Ilorin", lat: 8.5, lng: 4.55 },
  { iso: "NG-LA", state: "Lagos", name: "Ikeja", lat: 6.6, lng: 3.35 },
  { iso: "NG-NA", state: "Nasarawa", name: "Lafia", lat: 8.49, lng: 8.52 },
  { iso: "NG-NI", state: "Niger", name: "Minna", lat: 9.62, lng: 6.55 },
  { iso: "NG-OG", state: "Ogun", name: "Abeokuta", lat: 7.16, lng: 3.35 },
  { iso: "NG-ON", state: "Ondo", name: "Akure", lat: 7.25, lng: 5.2 },
  { iso: "NG-OS", state: "Osun", name: "Osogbo", lat: 7.77, lng: 4.56 },
  { iso: "NG-OY", state: "Oyo", name: "Ibadan", lat: 7.38, lng: 3.9 },
  { iso: "NG-PL", state: "Plateau", name: "Jos", lat: 9.9, lng: 8.86 },
  { iso: "NG-RI", state: "Rivers", name: "Port Harcourt", lat: 4.82, lng: 7.03 },
  { iso: "NG-SO", state: "Sokoto", name: "Sokoto", lat: 13.06, lng: 5.24 },
  { iso: "NG-TA", state: "Taraba", name: "Jalingo", lat: 8.89, lng: 11.36 },
  { iso: "NG-YO", state: "Yobe", name: "Damaturu", lat: 11.75, lng: 11.96 },
  { iso: "NG-ZA", state: "Zamfara", name: "Gusau", lat: 12.17, lng: 6.66 },
];
