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

export const INDONESIA_PROVINCES: ProvinceSummary[] = Object.entries(PROVINCE_REGION_CODES).map(
  ([code, regionCode]) => {
    const names: Record<string, string> = {
      '1713': 'Aceh',
      '1735': 'Sumatera Utara',
      '1739': 'Sumatera Barat',
      '1736': 'Riau',
      '1732': 'Jambi',
      '1722': 'Sumatera Selatan',
      '1717': 'Bengkulu',
      '1721': 'Lampung',
      '1723': 'Bangka-Belitung',
      '1730': 'Kepulauan Riau',
      '1719': 'Jakarta Raya',
      '1715': 'Jawa Barat',
      '1716': 'Jawa Tengah',
      '1740': 'Yogyakarta',
      '1725': 'Jawa Timur',
      '1718': 'Banten',
      '1724': 'Bali',
      '1742': 'Nusa Tenggara Barat',
      '1727': 'Nusa Tenggara Timur',
      '1720': 'Kalimantan Barat',
      '1733': 'Kalimantan Tengah',
      '1726': 'Kalimantan Selatan',
      '1714': 'Kalimantan Timur',
      '1737': 'Sulawesi Utara',
      '1744': 'Sulawesi Tengah',
      '1728': 'Sulawesi Selatan',
      '1743': 'Sulawesi Tenggara',
      '1731': 'Gorontalo',
      '1729': 'Sulawesi Barat',
      '1741': 'Maluku',
      '1738': 'Maluku Utara',
      '1734': 'Irian Jaya Barat',
      '1745': 'Papua'
    }
    return {
      code,
      name: names[code] ?? code,
      regionCode,
      hasData: false,
      health: null,
      bgpCount: null,
      bgpPct: null,
      probingCount: null,
      probingPct: null,
      medianRtt: null,
      lossPct: null
    }
  }
)

const ASN_METADATA: Array<{ code: string; name: string; ispId: string }> = [
  { code: '7713', name: 'TELKOMNET-AS-AP (Telkom / IndiHome)', ispId: 'telkom' },
  { code: '17974', name: 'TELKOMNET-AS2-AP (Telkom)', ispId: 'telkom' },
  { code: '23693', name: 'TELKOMSEL-ASN-ID (Telkomsel)', ispId: 'telkomsel' },
  { code: '4761', name: 'INDOSAT-INP-AP (Indosat / IOH)', ispId: 'indosat' },
  { code: '24203', name: 'NAPXLNET-AS-ID (XL Axiata)', ispId: 'xl' },
  { code: '139994', name: 'XLNET-FTTH-ID (XL Satu Fiber)', ispId: 'xl' },
  { code: '133798', name: 'SMARTFREN-AS-ID (Smartfren)', ispId: 'smartfren' },
  { code: '17451', name: 'BIZNET-AS-AP (Biznet Networks)', ispId: 'biznet' },
  { code: '38482', name: 'BIZNET2-AS-ID (Biznet)', ispId: 'biznet' },
  { code: '63859', name: 'MYREPUBLIC-AS-ID (MyRepublic)', ispId: 'myrepublic' },
  { code: '9905', name: 'LINKNET-ID-AP (Link Net / First Media)', ispId: 'linknet' },
  { code: '9341', name: 'ICONPLN-ID-AP-ISP (ICONNET)', ispId: 'iconnet' },
  { code: '135478', name: 'ASN-CBNBroadband (CBN)', ispId: 'cbn' },
  { code: '4795', name: 'INDONET-AS-AP (Indonet)', ispId: 'indonet' },
  { code: '17670', name: 'MNCKABELMEDIACOM-ID (MNC Play)', ispId: 'mncplay' },
  { code: '23947', name: 'MORATELINDONAP-AS-ID (Moratelindo / Oxygen.id)', ispId: 'moratel' },
  { code: '4800', name: 'LINTASARTA-AS-AP (Lintasarta)', ispId: 'lintasarta' },
  { code: '38758', name: 'HYPERNET-AS-ID (Hypernet)', ispId: 'hypernet' }
]

export const INDONESIA_ASNS: AsnSummary[] = ASN_METADATA.map(item => ({
  ...item,
  hasData: false,
  health: null,
  bgpCount: null,
  bgpPct: null,
  probingCount: null,
  probingPct: null,
  medianRtt: null,
  lossPct: null,
  downloadMbps: null,
  uploadMbps: null,
  jitterMs: null,
  bgpEvents: null,
  ddosLevel: '—'
}))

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
