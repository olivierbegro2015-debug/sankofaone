// Curated translations of the per-country journey labels (registry certificate, constitutive act, extra step, ID, filing desk).
// Order: [français, English, português, español, العربية]. The country's own term is kept unchanged in its own language.
import { addSourceTranslations } from './appI18n';

addSourceTranslations({
  // Constitutive acts
  'Statuts': ['Statuts', 'Articles of association', 'Estatutos', 'Estatutos', 'النظام الأساسي'],
  'Statuts notariés': ['Statuts notariés', 'Notarised articles of association', 'Estatutos notariais', 'Estatutos notariales', 'نظام أساسي موثق'],
  'Contrat constitutif': ['Contrat constitutif', 'Memorandum of incorporation', 'Contrato de constituição', 'Contrato constitutivo', 'عقد التأسيس'],
  'Estatutos': ['Statuts', 'Articles of association', 'Estatutos', 'Estatutos', 'النظام الأساسي'],
  'Company constitution': ['Constitution de la société', 'Company constitution', 'Estatutos da sociedade', 'Estatutos de la sociedad', 'دستور الشركة'],
  'Memorandum & Articles of Association': ['Acte constitutif et statuts', 'Memorandum & Articles of Association', 'Ato constitutivo e estatutos', 'Escritura de constitución y estatutos', 'عقد التأسيس والنظام الأساسي'],
  'Memorandum & Articles': ['Acte constitutif et statuts', 'Memorandum & Articles', 'Ato constitutivo e estatutos', 'Escritura de constitución y estatutos', 'عقد التأسيس والنظام الأساسي'],
  'Articles of Association': ['Statuts', 'Articles of Association', 'Estatutos', 'Estatutos', 'النظام الأساسي'],
  'Articles of Incorporation': ['Statuts constitutifs', 'Articles of Incorporation', 'Estatutos de constituição', 'Estatutos de constitución', 'عقد تأسيس الشركة'],
  'Memorandum of Incorporation': ['Acte constitutif', 'Memorandum of Incorporation', 'Ato constitutivo', 'Acta constitutiva', 'عقد التأسيس'],
  // Registry certificates
  'Registre de commerce': ['Registre de commerce', 'Commercial register extract', 'Registo comercial', 'Registro mercantil', 'السجل التجاري'],
  'Extrait du registre de commerce': ['Extrait du registre de commerce', 'Commercial register extract', 'Certidão do registo comercial', 'Extracto del registro mercantil', 'مستخرج السجل التجاري'],
  'Extrait du registre du commerce': ['Extrait du registre du commerce', 'Commercial register extract', 'Certidão do registo comercial', 'Extracto del registro mercantil', 'مستخرج السجل التجاري'],
  'Extrait du registre de commerce CNRC': ['Extrait du registre de commerce CNRC', 'CNRC commercial register extract', 'Certidão do registo comercial CNRC', 'Extracto del registro mercantil CNRC', 'مستخرج السجل التجاري CNRC'],
  'Extrait du Registre national des entreprises': ['Extrait du Registre national des entreprises', 'National Business Register extract', 'Certidão do Registo nacional das empresas', 'Extracto del Registro nacional de empresas', 'مستخرج السجل الوطني للمؤسسات'],
  'Extrait du registre de commerce et des sociétés': ['Extrait du registre de commerce et des sociétés', 'Trade and companies register extract', 'Certidão do registo comercial e das sociedades', 'Extracto del registro mercantil y de sociedades', 'مستخرج سجل التجارة والشركات'],
  'Extrait du registre du commerce et des sociétés': ['Extrait du registre du commerce et des sociétés', 'Trade and companies register extract', 'Certidão do registo comercial e das sociedades', 'Extracto del registro mercantil y de sociedades', 'مستخرج سجل التجارة والشركات'],
  'Certificate of Incorporation': ['Certificat de constitution', 'Certificate of Incorporation', 'Certidão de constituição', 'Certificado de constitución', 'شهادة التأسيس'],
  'Certificate of Domestic Company Registration': ['Certificat d’immatriculation de société nationale', 'Certificate of Domestic Company Registration', 'Certidão de registo de sociedade nacional', 'Certificado de registro de sociedad nacional', 'شهادة تسجيل شركة محلية'],
  'Business Registration Certificate': ['Certificat d’enregistrement d’entreprise', 'Business Registration Certificate', 'Certidão de registo da empresa', 'Certificado de registro de empresa', 'شهادة تسجيل المنشأة'],
  'Commercial Registration Certificate': ['Certificat d’immatriculation commerciale', 'Commercial Registration Certificate', 'Certidão de registo comercial', 'Certificado de registro mercantil', 'شهادة السجل التجاري'],
  'Registration certificate': ['Certificat d’immatriculation', 'Registration certificate', 'Certidão de registo', 'Certificado de registro', 'شهادة التسجيل'],
  'Registo comercial': ['Registre de commerce', 'Commercial register', 'Registo comercial', 'Registro mercantil', 'السجل التجاري'],
  'Certidão do registo comercial': ['Certificat du registre de commerce', 'Commercial register certificate', 'Certidão do registo comercial', 'Certificado del registro mercantil', 'شهادة السجل التجاري'],
  'Certidão do registo': ['Certificat d’immatriculation', 'Registration certificate', 'Certidão do registo', 'Certificado de registro', 'شهادة التسجيل'],
  'Business licence': ['Licence commerciale', 'Business licence', 'Licença comercial', 'Licencia comercial', 'رخصة تجارية'],
  'Trade licence': ['Licence commerciale', 'Trade licence', 'Licença comercial', 'Licencia comercial', 'رخصة تجارية'],
  'Business Registration Number': ['Numéro d’enregistrement d’entreprise', 'Business Registration Number', 'Número de registo da empresa', 'Número de registro de empresa', 'رقم تسجيل المنشأة'],
  // Extra steps
  'Certificat négatif OMPIC': ['Certificat négatif OMPIC', 'OMPIC name availability certificate', 'Certificado negativo OMPIC', 'Certificado negativo OMPIC', 'الشهادة السلبية OMPIC'],
  'Publication au BOAL': ['Publication au BOAL', 'Publication in the BOAL', 'Publicação no BOAL', 'Publicación en el BOAL', 'النشر في النشرة الرسمية للإعلانات القانونية'],
  'Publication au JORT': ['Publication au JORT', 'Publication in the JORT', 'Publicação no JORT', 'Publicación en el JORT', 'النشر في الرائد الرسمي'],
  'Publicação no Diário da República': ['Publication au Diário da República', 'Publication in the Diário da República', 'Publicação no Diário da República', 'Publicación en el Diário da República', 'النشر في الجريدة الرسمية'],
  'Publicação no Boletim da República': ['Publication au Boletim da República', 'Publication in the Boletim da República', 'Publicação no Boletim da República', 'Publicación en el Boletim da República', 'النشر في الجريدة الرسمية'],
  'Carte statistique': ['Carte statistique', 'Statistical card', 'Cartão estatístico', 'Tarjeta estadística', 'البطاقة الإحصائية'],
  // Identity documents
  'ID ou passeport': ['Pièce d’identité ou passeport', 'ID or passport', 'BI ou passaporte', 'DNI o pasaporte', 'الهوية أو جواز السفر'],
  'NIN ou passeport': ['NIN ou passeport', 'NIN or passport', 'NIN ou passaporte', 'NIN o pasaporte', 'الرقم الوطني NIN أو جواز السفر'],
  'NIDA ou passeport': ['Carte NIDA ou passeport', 'NIDA ID or passport', 'Cartão NIDA ou passaporte', 'Tarjeta NIDA o pasaporte', 'بطاقة NIDA أو جواز السفر'],
  'NRC ou passeport': ['Carte NRC ou passeport', 'NRC or passport', 'Cartão NRC ou passaporte', 'Tarjeta NRC o pasaporte', 'بطاقة NRC أو جواز السفر'],
  'Omang ou passeport': ['Carte Omang ou passeport', 'Omang or passport', 'Cartão Omang ou passaporte', 'Tarjeta Omang o pasaporte', 'بطاقة أومانغ أو جواز السفر'],
  'National ID ou passeport': ['Carte nationale d’identité ou passeport', 'National ID or passport', 'Bilhete de identidade ou passaporte', 'Documento nacional de identidad o pasaporte', 'البطاقة الوطنية أو جواز السفر'],
  'Carte d’identité ou passeport': ['Carte d’identité ou passeport', 'ID card or passport', 'Bilhete de identidade ou passaporte', 'Documento de identidad o pasaporte', 'بطاقة الهوية أو جواز السفر'],
  'Ghana Card': ['Carte Ghana Card', 'Ghana Card', 'Cartão Ghana Card', 'Tarjeta Ghana Card', 'بطاقة غانا'],
  // Filing desks written in full
  'Ministry of Justice': ['Ministère de la Justice', 'Ministry of Justice', 'Ministério da Justiça', 'Ministerio de Justicia', 'وزارة العدل'],
  'Registrar General': ['Greffe général', 'Registrar General', 'Conservatória geral', 'Registro general', 'المسجل العام'],
  'Registrar of Companies': ['Registre des sociétés', 'Registrar of Companies', 'Registo das sociedades', 'Registro de sociedades', 'مسجل الشركات'],
  'Registre du commerce': ['Registre du commerce', 'Commercial register', 'Registo comercial', 'Registro mercantil', 'السجل التجاري'],
  'Maison de l’entreprise': ['Maison de l’entreprise', 'Business centre', 'Casa da empresa', 'Casa de la empresa', 'دار المؤسسة'],
  'Empresa Online': ['Empresa Online', 'Empresa Online', 'Empresa Online', 'Empresa Online', 'Empresa Online'],
});
