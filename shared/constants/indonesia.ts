import type { AsnSummary, IspGroup, ProvinceSummary } from '../types/health'

// Official Kemendagri/BPS 2-digit province codes (west-to-east order)
export const PROVINCE_REGION_CODES: Record<string, string> = {
  '1713': '11', // Aceh
  '1735': '12', // Sumatera Utara
  '1739': '13', // Sumatera Barat
  '1736': '14', // Riau
  '1732': '15', // Jambi
  '1722': '16', // Sumatera Selatan
  '1717': '17', // Bengkulu
  '1721': '18', // Lampung
  '1723': '19', // Kep. Bangka Belitung
  '1730': '21', // Kepulauan Riau
  '1719': '31', // DKI Jakarta (Jakarta Raya)
  '1715': '32', // Jawa Barat
  '1716': '33', // Jawa Tengah
  '1740': '34', // DI Yogyakarta
  '1725': '35', // Jawa Timur
  '1718': '36', // Banten
  '1724': '51', // Bali
  '1742': '52', // Nusa Tenggara Barat
  '1727': '53', // Nusa Tenggara Timur
  '1720': '61', // Kalimantan Barat
  '1733': '62', // Kalimantan Tengah
  '1726': '63', // Kalimantan Selatan
  '1714': '64', // Kalimantan Timur
  '1737': '71', // Sulawesi Utara
  '1744': '72', // Sulawesi Tengah
  '1728': '73', // Sulawesi Selatan
  '1743': '74', // Sulawesi Tenggara
  '1731': '75', // Gorontalo
  '1729': '76', // Sulawesi Barat
  '1741': '81', // Maluku
  '1738': '82', // Maluku Utara
  '1734': '92', // Papua Barat (Irian Jaya Barat)
  '1745': '91' // Papua
}

export const INDONESIA_PROVINCES: ProvinceSummary[] = [
  {
    code: '1713',
    name: 'Aceh',
    health: 93,
    bgpCount: 1120,
    bgpPct: 99.1,
    probingCount: 410,
    probingPct: 95.6,
    medianRtt: 248,
    lossPct: 38.2
  },
  {
    code: '1735',
    name: 'Sumatera Utara',
    health: 95,
    bgpCount: 2450,
    bgpPct: 99.4,
    probingCount: 920,
    probingPct: 97.1,
    medianRtt: 239,
    lossPct: 36.1
  },
  {
    code: '1739',
    name: 'Sumatera Barat',
    health: 91,
    bgpCount: 980,
    bgpPct: 99.2,
    probingCount: 360,
    probingPct: 95.3,
    medianRtt: 244,
    lossPct: 39.4
  },
  {
    code: '1736',
    name: 'Riau',
    health: 94,
    bgpCount: 1310,
    bgpPct: 99.5,
    probingCount: 490,
    probingPct: 96.8,
    medianRtt: 235,
    lossPct: 37.0
  },
  {
    code: '1730',
    name: 'Kepulauan Riau',
    health: 96,
    bgpCount: 1480,
    bgpPct: 99.7,
    probingCount: 560,
    probingPct: 97.9,
    medianRtt: 224,
    lossPct: 33.8
  },
  {
    code: '1732',
    name: 'Jambi',
    health: 90,
    bgpCount: 720,
    bgpPct: 99.0,
    probingCount: 270,
    probingPct: 94.8,
    medianRtt: 246,
    lossPct: 40.1
  },
  {
    code: '1722',
    name: 'Sumatera Selatan',
    health: 92,
    bgpCount: 1390,
    bgpPct: 99.3,
    probingCount: 510,
    probingPct: 95.9,
    medianRtt: 241,
    lossPct: 38.5
  },
  {
    code: '1723',
    name: 'Bangka-Belitung',
    health: 89,
    bgpCount: 420,
    bgpPct: 98.9,
    probingCount: 165,
    probingPct: 94.1,
    medianRtt: 249,
    lossPct: 41.2
  },
  {
    code: '1717',
    name: 'Bengkulu',
    health: 88,
    bgpCount: 390,
    bgpPct: 98.8,
    probingCount: 148,
    probingPct: 93.7,
    medianRtt: 252,
    lossPct: 42.0
  },
  {
    code: '1721',
    name: 'Lampung',
    health: 93,
    bgpCount: 1180,
    bgpPct: 99.4,
    probingCount: 445,
    probingPct: 96.4,
    medianRtt: 238,
    lossPct: 37.9
  },
  {
    code: '1718',
    name: 'Banten',
    health: 97,
    bgpCount: 3920,
    bgpPct: 99.8,
    probingCount: 1520,
    probingPct: 98.5,
    medianRtt: 228,
    lossPct: 34.5
  },
  {
    code: '1719',
    name: 'Jakarta Raya',
    health: 98,
    bgpCount: 14820,
    bgpPct: 99.9,
    probingCount: 5840,
    probingPct: 99.1,
    medianRtt: 221,
    lossPct: 32.1
  },
  {
    code: '1715',
    name: 'Jawa Barat',
    health: 96,
    bgpCount: 6850,
    bgpPct: 99.7,
    probingCount: 2640,
    probingPct: 98.2,
    medianRtt: 229,
    lossPct: 34.8
  },
  {
    code: '1716',
    name: 'Jawa Tengah',
    health: 95,
    bgpCount: 4120,
    bgpPct: 99.6,
    probingCount: 1580,
    probingPct: 97.6,
    medianRtt: 234,
    lossPct: 36.2
  },
  {
    code: '1740',
    name: 'Yogyakarta',
    health: 96,
    bgpCount: 1650,
    bgpPct: 99.7,
    probingCount: 640,
    probingPct: 98.0,
    medianRtt: 232,
    lossPct: 35.0
  },
  {
    code: '1725',
    name: 'Jawa Timur',
    health: 95,
    bgpCount: 5490,
    bgpPct: 99.6,
    probingCount: 2110,
    probingPct: 97.4,
    medianRtt: 236,
    lossPct: 36.4
  },
  {
    code: '1724',
    name: 'Bali',
    health: 96,
    bgpCount: 2240,
    bgpPct: 99.7,
    probingCount: 890,
    probingPct: 97.8,
    medianRtt: 237,
    lossPct: 35.6
  },
  {
    code: '1742',
    name: 'Nusa Tenggara Barat',
    health: 89,
    bgpCount: 690,
    bgpPct: 98.9,
    probingCount: 255,
    probingPct: 94.2,
    medianRtt: 251,
    lossPct: 42.3
  },
  {
    code: '1727',
    name: 'Nusa Tenggara Timur',
    health: 74,
    bgpCount: 510,
    bgpPct: 95.1,
    probingCount: 172,
    probingPct: 80.2,
    medianRtt: 279,
    lossPct: 51.8,
    outageNote: 'Penurunan Active Probing (-18%)'
  },
  {
    code: '1720',
    name: 'Kalimantan Barat',
    health: 91,
    bgpCount: 860,
    bgpPct: 99.2,
    probingCount: 320,
    probingPct: 95.4,
    medianRtt: 245,
    lossPct: 39.8
  },
  {
    code: '1733',
    name: 'Kalimantan Tengah',
    health: 87,
    bgpCount: 540,
    bgpPct: 98.7,
    probingCount: 198,
    probingPct: 93.1,
    medianRtt: 254,
    lossPct: 43.1
  },
  {
    code: '1726',
    name: 'Kalimantan Selatan',
    health: 92,
    bgpCount: 980,
    bgpPct: 99.3,
    probingCount: 370,
    probingPct: 96.0,
    medianRtt: 243,
    lossPct: 38.9
  },
  {
    code: '1714',
    name: 'Kalimantan Timur',
    health: 94,
    bgpCount: 1520,
    bgpPct: 99.5,
    probingCount: 580,
    probingPct: 96.9,
    medianRtt: 240,
    lossPct: 37.4
  },
  {
    code: '1737',
    name: 'Sulawesi Utara',
    health: 91,
    bgpCount: 760,
    bgpPct: 99.1,
    probingCount: 285,
    probingPct: 95.1,
    medianRtt: 247,
    lossPct: 40.2
  },
  {
    code: '1744',
    name: 'Sulawesi Tengah',
    health: 86,
    bgpCount: 490,
    bgpPct: 98.6,
    probingCount: 180,
    probingPct: 92.8,
    medianRtt: 256,
    lossPct: 43.7
  },
  {
    code: '1728',
    name: 'Sulawesi Selatan',
    health: 94,
    bgpCount: 1840,
    bgpPct: 99.5,
    probingCount: 710,
    probingPct: 96.7,
    medianRtt: 241,
    lossPct: 38.1
  },
  {
    code: '1743',
    name: 'Sulawesi Tenggara',
    health: 88,
    bgpCount: 460,
    bgpPct: 98.8,
    probingCount: 168,
    probingPct: 93.4,
    medianRtt: 255,
    lossPct: 42.9
  },
  {
    code: '1731',
    name: 'Gorontalo',
    health: 87,
    bgpCount: 310,
    bgpPct: 98.6,
    probingCount: 112,
    probingPct: 92.9,
    medianRtt: 258,
    lossPct: 44.0
  },
  {
    code: '1729',
    name: 'Sulawesi Barat',
    health: 85,
    bgpCount: 240,
    bgpPct: 98.5,
    probingCount: 88,
    probingPct: 92.2,
    medianRtt: 261,
    lossPct: 45.2
  },
  {
    code: '1741',
    name: 'Maluku',
    health: 78,
    bgpCount: 340,
    bgpPct: 96.0,
    probingCount: 118,
    probingPct: 82.4,
    medianRtt: 286,
    lossPct: 49.5,
    outageNote: 'Lonjakan RTT & Packet Loss'
  },
  {
    code: '1738',
    name: 'Maluku Utara',
    health: 86,
    bgpCount: 290,
    bgpPct: 98.6,
    probingCount: 105,
    probingPct: 92.5,
    medianRtt: 264,
    lossPct: 45.8
  },
  {
    code: '1734',
    name: 'Irian Jaya Barat',
    health: 54,
    bgpCount: 215,
    bgpPct: 85.8,
    probingCount: 64,
    probingPct: 61.5,
    medianRtt: 312,
    lossPct: 63.4,
    outageNote: 'Outage Aktif (IODA median alert)'
  },
  {
    code: '1745',
    name: 'Papua',
    health: 81,
    bgpCount: 480,
    bgpPct: 96.3,
    probingCount: 162,
    probingPct: 84.1,
    medianRtt: 278,
    lossPct: 48.6
  }
]

export const INDONESIA_ASNS: AsnSummary[] = [
  {
    code: '7713',
    name: 'TELKOMNET-AS-AP (Telkom / IndiHome)',
    ispId: 'telkom',
    health: 97,
    bgpCount: 18420,
    bgpPct: 99.9,
    probingCount: 6820,
    probingPct: 98.7,
    medianRtt: 229,
    lossPct: 34.2,
    downloadMbps: 42.8,
    uploadMbps: 18.4,
    jitterMs: 7.4,
    bgpEvents: 0,
    ddosLevel: 'Rendah (1.2%)'
  },
  {
    code: '17974',
    name: 'TELKOMNET-AS2-AP (Telkom)',
    ispId: 'telkom',
    health: 96,
    bgpCount: 6150,
    bgpPct: 99.8,
    probingCount: 2310,
    probingPct: 98.2,
    medianRtt: 233,
    lossPct: 35.8,
    downloadMbps: 39.5,
    uploadMbps: 16.2,
    jitterMs: 8.1,
    bgpEvents: 0,
    ddosLevel: 'Rendah (0.9%)'
  },
  {
    code: '23693',
    name: 'TELKOMSEL-ASN-ID (Telkomsel)',
    ispId: 'telkomsel',
    health: 96,
    bgpCount: 4120,
    bgpPct: 99.7,
    probingCount: 1580,
    probingPct: 97.9,
    medianRtt: 235,
    lossPct: 36.4,
    downloadMbps: 44.2,
    uploadMbps: 17.1,
    jitterMs: 8.0,
    bgpEvents: 0,
    ddosLevel: 'Rendah (1.0%)'
  },
  {
    code: '4761',
    name: 'INDOSAT-INP-AP (Indosat / IOH)',
    ispId: 'indosat',
    health: 94,
    bgpCount: 7240,
    bgpPct: 99.5,
    probingCount: 2590,
    probingPct: 97.1,
    medianRtt: 238,
    lossPct: 38.4,
    downloadMbps: 36.1,
    uploadMbps: 14.9,
    jitterMs: 8.8,
    bgpEvents: 1,
    ddosLevel: 'Sedang (2.8%)'
  },
  {
    code: '24203',
    name: 'NAPXLNET-AS-ID (XL Axiata)',
    ispId: 'xl',
    health: 95,
    bgpCount: 5180,
    bgpPct: 99.6,
    probingCount: 1890,
    probingPct: 97.8,
    medianRtt: 234,
    lossPct: 36.9,
    downloadMbps: 38.7,
    uploadMbps: 15.6,
    jitterMs: 8.3,
    bgpEvents: 0,
    ddosLevel: 'Rendah (1.4%)'
  },
  {
    code: '139994',
    name: 'XLNET-FTTH-ID (XL Satu Fiber)',
    ispId: 'xl',
    health: 95,
    bgpCount: 1240,
    bgpPct: 99.6,
    probingCount: 480,
    probingPct: 97.5,
    medianRtt: 231,
    lossPct: 35.1,
    downloadMbps: 52.4,
    uploadMbps: 24.8,
    jitterMs: 7.2,
    bgpEvents: 0,
    ddosLevel: 'Rendah (0.9%)'
  },
  {
    code: '133798',
    name: 'SMARTFREN-AS-ID (Smartfren)',
    ispId: 'smartfren',
    health: 93,
    bgpCount: 1920,
    bgpPct: 99.2,
    probingCount: 690,
    probingPct: 96.4,
    medianRtt: 242,
    lossPct: 39.2,
    downloadMbps: 29.8,
    uploadMbps: 11.4,
    jitterMs: 9.6,
    bgpEvents: 0,
    ddosLevel: 'Rendah (1.3%)'
  },
  {
    code: '17451',
    name: 'BIZNET-AS-AP (Biznet Networks)',
    ispId: 'biznet',
    health: 98,
    bgpCount: 3890,
    bgpPct: 99.9,
    probingCount: 1620,
    probingPct: 99.1,
    medianRtt: 218,
    lossPct: 29.8,
    downloadMbps: 68.4,
    uploadMbps: 44.2,
    jitterMs: 5.2,
    bgpEvents: 0,
    ddosLevel: 'Rendah (0.6%)'
  },
  {
    code: '38482',
    name: 'BIZNET2-AS-ID (Biznet)',
    ispId: 'biznet',
    health: 97,
    bgpCount: 980,
    bgpPct: 99.8,
    probingCount: 390,
    probingPct: 98.5,
    medianRtt: 221,
    lossPct: 31.0,
    downloadMbps: 64.0,
    uploadMbps: 41.0,
    jitterMs: 5.6,
    bgpEvents: 0,
    ddosLevel: 'Rendah (0.6%)'
  },
  {
    code: '63859',
    name: 'MYREPUBLIC-AS-ID (MyRepublic)',
    ispId: 'myrepublic',
    health: 96,
    bgpCount: 2140,
    bgpPct: 99.7,
    probingCount: 910,
    probingPct: 98.3,
    medianRtt: 224,
    lossPct: 31.5,
    downloadMbps: 61.2,
    uploadMbps: 38.9,
    jitterMs: 6.1,
    bgpEvents: 0,
    ddosLevel: 'Rendah (0.8%)'
  },
  {
    code: '9905',
    name: 'LINKNET-ID-AP (Link Net / First Media)',
    ispId: 'linknet',
    health: 93,
    bgpCount: 1920,
    bgpPct: 99.2,
    probingCount: 740,
    probingPct: 96.1,
    medianRtt: 236,
    lossPct: 37.6,
    downloadMbps: 41.4,
    uploadMbps: 16.2,
    jitterMs: 8.3,
    bgpEvents: 0,
    ddosLevel: 'Rendah (1.5%)'
  },
  {
    code: '9341',
    name: 'ICONPLN-ID-AP-ISP (ICONNET)',
    ispId: 'iconnet',
    health: 95,
    bgpCount: 2680,
    bgpPct: 99.5,
    probingCount: 1020,
    probingPct: 97.4,
    medianRtt: 232,
    lossPct: 35.9,
    downloadMbps: 48.6,
    uploadMbps: 29.4,
    jitterMs: 7.5,
    bgpEvents: 0,
    ddosLevel: 'Rendah (1.0%)'
  },
  {
    code: '135478',
    name: 'ASN-CBNBroadband (CBN)',
    ispId: 'cbn',
    health: 95,
    bgpCount: 1680,
    bgpPct: 99.6,
    probingCount: 670,
    probingPct: 97.9,
    medianRtt: 227,
    lossPct: 33.1,
    downloadMbps: 54.0,
    uploadMbps: 31.5,
    jitterMs: 6.8,
    bgpEvents: 0,
    ddosLevel: 'Rendah (1.1%)'
  },
  {
    code: '4795',
    name: 'INDONET-AS-AP (Indonet)',
    ispId: 'indonet',
    health: 95,
    bgpCount: 1120,
    bgpPct: 99.5,
    probingCount: 440,
    probingPct: 97.6,
    medianRtt: 229,
    lossPct: 33.8,
    downloadMbps: 51.2,
    uploadMbps: 28.0,
    jitterMs: 7.0,
    bgpEvents: 0,
    ddosLevel: 'Rendah (1.0%)'
  },
  {
    code: '17670',
    name: 'MNCKABELMEDIACOM-ID (MNC Play)',
    ispId: 'mncplay',
    health: 93,
    bgpCount: 1410,
    bgpPct: 99.1,
    probingCount: 510,
    probingPct: 96.2,
    medianRtt: 237,
    lossPct: 37.2,
    downloadMbps: 44.5,
    uploadMbps: 22.1,
    jitterMs: 7.9,
    bgpEvents: 0,
    ddosLevel: 'Rendah (1.2%)'
  },
  {
    code: '23947',
    name: 'MORATELINDONAP-AS-ID (Moratelindo / Oxygen.id)',
    ispId: 'moratel',
    health: 96,
    bgpCount: 2390,
    bgpPct: 99.7,
    probingCount: 920,
    probingPct: 98.1,
    medianRtt: 226,
    lossPct: 32.8,
    downloadMbps: 58.3,
    uploadMbps: 34.7,
    jitterMs: 6.4,
    bgpEvents: 0,
    ddosLevel: 'Rendah (0.9%)'
  },
  {
    code: '4800',
    name: 'LINTASARTA-AS-AP (Lintasarta)',
    ispId: 'lintasarta',
    health: 95,
    bgpCount: 1850,
    bgpPct: 99.6,
    probingCount: 730,
    probingPct: 97.7,
    medianRtt: 230,
    lossPct: 34.4,
    downloadMbps: 47.0,
    uploadMbps: 26.5,
    jitterMs: 7.1,
    bgpEvents: 0,
    ddosLevel: 'Rendah (1.1%)'
  },
  {
    code: '38758',
    name: 'HYPERNET-AS-ID (Hypernet)',
    ispId: 'hypernet',
    health: 94,
    bgpCount: 920,
    bgpPct: 99.4,
    probingCount: 360,
    probingPct: 96.9,
    medianRtt: 233,
    lossPct: 35.6,
    downloadMbps: 46.2,
    uploadMbps: 24.9,
    jitterMs: 7.6,
    bgpEvents: 0,
    ddosLevel: 'Rendah (1.1%)'
  }
]

export const INDONESIA_ISPS: IspGroup[] = [
  {
    id: 'telkom',
    name: 'Telkom Indonesia (IndiHome)',
    shortName: 'Telkom',
    asns: ['7713', '17974']
  },
  { id: 'telkomsel', name: 'Telkomsel', shortName: 'Telkomsel', asns: ['23693'] },
  { id: 'indosat', name: 'Indosat Ooredoo Hutchison (IOH)', shortName: 'Indosat', asns: ['4761'] },
  { id: 'xl', name: 'XL Axiata / XL Satu', shortName: 'XL Axiata', asns: ['24203', '139994'] },
  { id: 'smartfren', name: 'Smartfren', shortName: 'Smartfren', asns: ['133798'] },
  { id: 'biznet', name: 'Biznet Networks', shortName: 'Biznet', asns: ['17451', '38482'] },
  { id: 'myrepublic', name: 'MyRepublic Indonesia', shortName: 'MyRepublic', asns: ['63859'] },
  { id: 'linknet', name: 'Link Net / First Media', shortName: 'Link Net', asns: ['9905'] },
  { id: 'iconnet', name: 'ICONNET (PLN Icon Plus)', shortName: 'ICONNET', asns: ['9341'] },
  { id: 'cbn', name: 'CBN Broadband', shortName: 'CBN', asns: ['135478'] },
  { id: 'indonet', name: 'Indonet', shortName: 'Indonet', asns: ['4795'] },
  { id: 'mncplay', name: 'MNC Play', shortName: 'MNC Play', asns: ['17670'] },
  {
    id: 'moratel',
    name: 'Moratelindo / Oxygen.id',
    shortName: 'Moratelindo',
    asns: ['23947']
  },
  { id: 'lintasarta', name: 'Lintasarta', shortName: 'Lintasarta', asns: ['4800'] },
  { id: 'hypernet', name: 'Hypernet', shortName: 'Hypernet', asns: ['38758'] }
]
