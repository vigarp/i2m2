import type { AsnSummary, ProvinceSummary } from '../types/health'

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

// Mapping from IODA region code to Cloudflare Radar ADM1 geoId
export const PROVINCE_CF_GEO_IDS: Record<string, string> = {
  '1713': '1215638', // Aceh
  '1735': '1213642', // Sumatera Utara (North Sumatra)
  '1739': '1626197', // Sumatera Barat (West Sumatra)
  '1736': '1629652', // Riau
  '1732': '1642856', // Jambi
  '1722': '1626196', // Sumatera Selatan (South Sumatra)
  '1717': '1649147', // Bengkulu
  '1721': '1638535', // Lampung
  '1723': '1923047', // Kep. Bangka Belitung
  '1730': '1996551', // Kepulauan Riau (Riau Islands)
  '1719': '1642907', // DKI Jakarta (Jakarta)
  '1715': '1642672', // Jawa Barat (West Java)
  '1716': '1642669', // Jawa Tengah (Central Java)
  '1740': '1621176', // DI Yogyakarta
  '1725': '1642668', // Jawa Timur (East Java)
  '1718': '1923045', // Banten
  '1724': '1650535', // Bali
  '1742': '1633792', // Nusa Tenggara Barat (West Nusa Tenggara)
  '1727': '1633791', // Nusa Tenggara Timur (East Nusa Tenggara)
  '1720': '1641900', // Kalimantan Barat (West Kalimantan)
  '1733': '1641898', // Kalimantan Tengah (Central Kalimantan)
  '1726': '1641899', // Kalimantan Selatan (South Kalimantan)
  '1714': '1641897', // Kalimantan Timur (East Kalimantan)
  '1737': '1626229', // Sulawesi Utara (North Sulawesi)
  '1744': '1626231', // Sulawesi Tengah (Central Sulawesi)
  '1728': '1626232', // Sulawesi Selatan (South Sulawesi)
  '1743': '1626230', // Sulawesi Tenggara (Southeast Sulawesi)
  '1731': '1923046', // Gorontalo
  '1729': '1996550', // Sulawesi Barat (West Sulawesi)
  '1741': '1636627', // Maluku
  '1738': '1958070', // Maluku Utara (North Maluku)
  '1734': '1996549', // Papua Barat (West Papua)
  '1745': '1643012' // Papua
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

const ASN_METADATA: Array<{ code: string; name: string }> = [
  { code: '7713', name: 'TELKOMNET-AS-AP (Telkom / IndiHome)' },
  { code: '17974', name: 'TELKOMNET-AS2-AP (Telkom)' },
  { code: '23693', name: 'TELKOMSEL-ASN-ID (Telkomsel)' },
  { code: '4761', name: 'INDOSAT-INP-AP (Indosat / IOH)' },
  { code: '24203', name: 'NAPXLNET-AS-ID (XL Axiata)' },
  { code: '139994', name: 'XLNET-FTTH-ID (XL Satu Fiber)' },
  { code: '133798', name: 'SMARTFREN-AS-ID (Smartfren)' },
  { code: '17451', name: 'BIZNET-AS-AP (Biznet Networks)' },
  { code: '38482', name: 'BIZNET2-AS-ID (Biznet)' },
  { code: '63859', name: 'MYREPUBLIC-AS-ID (MyRepublic)' },
  { code: '9905', name: 'LINKNET-ID-AP (Link Net / First Media)' },
  { code: '9341', name: 'ICONPLN-ID-AP-ISP (ICONNET)' },
  { code: '135478', name: 'ASN-CBNBroadband (CBN)' },
  { code: '4795', name: 'INDONET-AS-AP (Indonet)' },
  { code: '17670', name: 'MNCKABELMEDIACOM-ID (MNC Play)' },
  { code: '23947', name: 'MORATELINDONAP-AS-ID (Moratelindo / Oxygen.id)' },
  { code: '4800', name: 'LINTASARTA-AS-AP (Lintasarta)' },
  { code: '38758', name: 'HYPERNET-AS-ID (Hypernet)' }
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
