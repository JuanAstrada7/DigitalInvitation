import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import Invitation from "../models/Invitation.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, "../.env") });

const CASAMIENTO_AUDIO = "/assets/demos/music/casamiento.mp3";
const CUMPLEANOS_AUDIO = "/assets/demos/music/cumpleanos.mp3";
const PRINCESAS_AUDIO = "/assets/demos/music/princesas.mp3";
const SPIDERMAN_AUDIO = "/assets/demos/music/spiderman.mp3";

const DEMO_INVITATIONS = [
  // --- CASAMIENTOS ---
  {
    slug: "demo-vintage-boda",
    templateId: "Vintage",
    status: "active",
    isPaid: true,
    hostContact: {
      name: "Demo Vintage",
      whatsapp: "5493510000000",
      email: "demo-vintage@example.com",
    },
    eventData: {
      eventType: "wedding",
      title: "Camila & Tomás",
      hosts: ["Camila", "Tomás"],
      eventDate: "2027-04-18T20:00:00.000Z",
      rsvpDeadline: "2027-03-20T23:59:59.000Z",
      dressCode: "Elegante",
      musicUrl: CASAMIENTO_AUDIO,
      coverImage: "/assets/demos/bodas/vintage-cover.webp",
      galleryImages: [
        "/assets/demos/bodas/vintage-1.webp",
        "/assets/demos/bodas/vintage-2.webp",
        "/assets/demos/bodas/vintage-3.webp",
      ],
      welcomeMessage:
        "¡Queremos compartir con ustedes este día tan especial y celebrar rodeados de quienes más queremos!",
      cardPrice: 0,
    },
    locations: {
      ceremony: {
        title: "Parroquia del Pilar",
        address: "Olmos 265, Córdoba",
        mapUrl: "https://maps.google.com/?q=Parroquia+del+Pilar+Cordoba",
        time: "19:30 hs",
      },
      party: {
        title: "Estancia La Soñada",
        address: "Camino a San Carlos Km 8, Córdoba",
        mapUrl: "https://maps.google.com/?q=Camino+a+San+Carlos+Cordoba",
        time: "21:00 hs",
      },
    },
    giftRegistry: {
      enabled: true,
      message:
        "Si deseás hacernos un regalo, podés ayudarnos con nuestra luna de miel.",
      bankName: "Banco Galicia",
      alias: "CAMILA.TOMAS.BODA",
      cbu: "0070000030000012345678",
      holderName: "Camila y Tomás",
    },
  },
  {
    slug: "demo-minimalist-boda",
    templateId: "Minimalist",
    status: "active",
    isPaid: true,
    hostContact: {
      name: "Demo Minimalist",
      whatsapp: "5493510000000",
      email: "demo-minimalist@example.com",
    },
    eventData: {
      eventType: "wedding",
      title: "Lucía & Martín",
      hosts: ["Lucía", "Martín"],
      eventDate: "2027-05-10T19:30:00.000Z",
      rsvpDeadline: "2027-04-15T23:59:59.000Z",
      dressCode: "Formal / Elegante",
      musicUrl: CASAMIENTO_AUDIO,
      coverImage: "/assets/demos/bodas/minimalist-cover.webp",
      galleryImages: [
        "/assets/demos/bodas/minimalist-1.webp",
        "/assets/demos/bodas/minimalist-2.webp",
        "/assets/demos/bodas/minimalist-3.webp",
      ],
      welcomeMessage:
        "Nos casamos y queremos celebrarlo a tu lado en una noche inolvidable.",
      cardPrice: 0,
    },
    locations: {
      ceremony: {
        title: "Registro Civil & Ceremonia",
        address: "Av. Colón 50, Córdoba",
        mapUrl: "https://maps.google.com/?q=Av+Colon+50+Cordoba",
        time: "19:00 hs",
      },
      party: {
        title: "Salón Mirador del Parque",
        address: "Av. Hipólito Yrigoyen 420, Córdoba",
        mapUrl: "https://maps.google.com/?q=Hipolito+Yrigoyen+420+Cordoba",
        time: "21:30 hs",
      },
    },
    giftRegistry: {
      enabled: true,
      message: "Tu presencia es nuestro mejor regalo. Si querés sumar un detalle:",
      bankName: "BBVA",
      alias: "LUCIA.MARTIN.CASAMIENTO",
      cbu: "0170000040000098765432",
      holderName: "Lucía y Martín",
    },
  },
  {
    slug: "demo-botanical-boda",
    templateId: "Botanical",
    status: "active",
    isPaid: true,
    hostContact: {
      name: "Demo Botanical",
      whatsapp: "5493510000000",
      email: "demo-botanical@example.com",
    },
    eventData: {
      eventType: "wedding",
      title: "Martín & Lucas",
      hosts: ["Martín", "Lucas"],
      eventDate: "2027-03-27T17:30:00.000Z",
      rsvpDeadline: "2027-02-25T23:59:59.000Z",
      dressCode: "Campestre chic",
      musicUrl: CASAMIENTO_AUDIO,
      coverImage: "/assets/demos/bodas/botanical-cover.webp",
      galleryImages: [
        "/assets/demos/bodas/botanical-1.webp",
        "/assets/demos/bodas/botanical-2.webp",
        "/assets/demos/bodas/botanical-3.webp",
      ],
      welcomeMessage:
        "Una tarde al aire libre rodeados de naturaleza, música y afecto.",
      cardPrice: 0,
    },
    locations: {
      ceremony: {
        title: "Jardín de los Aromos",
        address: "Ruta E-53 Km 12, Sierras Chicas",
        mapUrl: "https://maps.google.com/?q=Ruta+E53+Km+12+Cordoba",
        time: "17:30 hs",
      },
      party: {
        title: "Galería del Bosque",
        address: "Ruta E-53 Km 12, Sierras Chicas",
        mapUrl: "https://maps.google.com/?q=Ruta+E53+Km+12+Cordoba",
        time: "19:30 hs",
      },
    },
    giftRegistry: {
      enabled: true,
      message: "Si nos querés acompañar con un aporte para nuestro próximo viaje:",
      bankName: "Santander",
      alias: "MARTIN.LUCAS.JARDIN",
      cbu: "0720000020000055544433",
      holderName: "Martín y Lucas",
    },
  },

  // --- 15 AÑOS ---
  {
    slug: "demo-festive-quince",
    templateId: "Festive",
    status: "active",
    isPaid: true,
    hostContact: {
      name: "Demo Festive",
      whatsapp: "5493510000000",
      email: "demo-festive@example.com",
    },
    eventData: {
      eventType: "quinceanera",
      title: "Mis 15 • Vanesa",
      hosts: ["Vanesa"],
      eventDate: "2027-06-12T21:00:00.000Z",
      rsvpDeadline: "2027-05-15T23:59:59.000Z",
      dressCode: "Elegante sport",
      musicUrl: CUMPLEANOS_AUDIO,
      coverImage: "/assets/demos/quince/festive-cover.webp",
      galleryImages: [
        "/assets/demos/quince/festive-1.webp",
        "/assets/demos/quince/festive-2.webp",
        "/assets/demos/quince/festive-3.webp",
      ],
      welcomeMessage:
        "¡Llegaron mis 15 y quiero festejarlo bailando con todos ustedes!",
      cardPrice: 0,
    },
    locations: {
      party: {
        title: "Salón Paseo del Parque",
        address: "Bv. Chacabuco 780, Córdoba",
        mapUrl: "https://maps.google.com/?q=Bv+Chacabuco+780+Cordoba",
        time: "21:00 hs",
      },
    },
    giftRegistry: {
      enabled: false,
      message: "",
      bankName: "",
      alias: "",
      cbu: "",
      holderName: "",
    },
  },
  {
    slug: "demo-glam-quince",
    templateId: "Glam",
    status: "active",
    isPaid: true,
    hostContact: {
      name: "Demo Glam",
      whatsapp: "5493510000000",
      email: "demo-glam@example.com",
    },
    eventData: {
      eventType: "quinceanera",
      title: "15 Años • Isabella",
      hosts: ["Isabella"],
      eventDate: "2027-07-03T21:30:00.000Z",
      rsvpDeadline: "2027-06-05T23:59:59.000Z",
      dressCode: "Gala / Noche",
      musicUrl: CUMPLEANOS_AUDIO,
      coverImage: "/assets/demos/quince/glam-cover.webp",
      galleryImages: [
        "/assets/demos/quince/glam-1.webp",
        "/assets/demos/quince/glam-2.webp",
        "/assets/demos/quince/glam-3.webp",
      ],
      welcomeMessage:
        "Una noche mágica y llena de luces para celebrar mis 15 años.",
      cardPrice: 0,
    },
    locations: {
      party: {
        title: "Grand Salon Eventos",
        address: "Av. Rafael Núñez 4100, Córdoba",
        mapUrl: "https://maps.google.com/?q=Av+Rafael+Nunez+4100+Cordoba",
        time: "21:30 hs",
      },
    },
    giftRegistry: {
      enabled: true,
      message: "Si querés hacerme un presente para mis proyectos:",
      bankName: "Banco Macro",
      alias: "ISABELLA.QUINCE.15",
      cbu: "2850000040000011223344",
      holderName: "Isabella",
    },
  },

  // --- COMUNIÓN Y BAUTISMO ---
  {
    slug: "demo-classic-comunion",
    templateId: "Classic",
    status: "active",
    isPaid: true,
    hostContact: {
      name: "Demo Classic",
      whatsapp: "5493510000000",
      email: "demo-classic@example.com",
    },
    eventData: {
      eventType: "communion",
      title: "Mi Primera Comunión • Martina",
      hosts: ["Martina"],
      eventDate: "2027-09-19T11:00:00.000Z",
      rsvpDeadline: "2027-08-25T23:59:59.000Z",
      dressCode: "Clásico",
      musicUrl: CASAMIENTO_AUDIO,
      coverImage: "/assets/demos/comunion/classic-cover.webp",
      galleryImages: [
        "/assets/demos/comunion/classic-1.webp",
        "/assets/demos/comunion/classic-2.webp",
        "/assets/demos/comunion/classic-3.webp",
      ],
      welcomeMessage:
        "Acompañanos en este paso tan importante y compartamos luego un almuerzo en familia.",
      cardPrice: 0,
    },
    locations: {
      ceremony: {
        title: "Capilla San José",
        address: "San Jerónimo 520, Córdoba",
        mapUrl: "https://maps.google.com/?q=San+Jeronimo+520+Cordoba",
        time: "11:00 hs",
      },
      party: {
        title: "Quinta Los Álamos",
        address: "Camino a Villa Allende Km 5, Córdoba",
        mapUrl: "https://maps.google.com/?q=Camino+a+Villa+Allende+Km+5+Cordoba",
        time: "13:00 hs",
      },
    },
    giftRegistry: {
      enabled: false,
      message: "",
      bankName: "",
      alias: "",
      cbu: "",
      holderName: "",
    },
  },
  {
    slug: "demo-celestial-comunion",
    templateId: "Celestial",
    status: "active",
    isPaid: true,
    hostContact: {
      name: "Demo Celestial",
      whatsapp: "5493510000000",
      email: "demo-celestial@example.com",
    },
    eventData: {
      eventType: "communion",
      title: "Bautismo y Comunión • Ciro",
      hosts: ["Ciro"],
      eventDate: "2027-10-09T12:00:00.000Z",
      rsvpDeadline: "2027-09-15T23:59:59.000Z",
      dressCode: "Casual elegante",
      musicUrl: CASAMIENTO_AUDIO,
      coverImage: "/assets/demos/comunion/celestial-cover.webp",
      galleryImages: [
        "/assets/demos/comunion/celestial-1.webp",
        "/assets/demos/comunion/celestial-2.webp",
        "/assets/demos/comunion/celestial-3.webp",
      ],
      welcomeMessage:
        "Compartimos la alegría de este encuentro familiar lleno de cariño.",
      cardPrice: 0,
    },
    locations: {
      ceremony: {
        title: "Iglesia Nuestra Señora del Carmen",
        address: "Figueroa Alcorta 160, Córdoba",
        mapUrl: "https://maps.google.com/?q=Figueroa+Alcorta+160+Cordoba",
        time: "12:00 hs",
      },
      party: {
        title: "Restaurante del Bosque",
        address: "Av. Lugones 1200, Córdoba",
        mapUrl: "https://maps.google.com/?q=Av+Lugones+1200+Cordoba",
        time: "14:00 hs",
      },
    },
    giftRegistry: {
      enabled: false,
      message: "",
      bankName: "",
      alias: "",
      cbu: "",
      holderName: "",
    },
  },

  // --- CUMPLEAÑOS ---
  {
    slug: "demo-aventura-cumple",
    templateId: "Celestial",
    status: "active",
    isPaid: true,
    hostContact: {
      name: "Demo Aventura",
      whatsapp: "5493510000000",
      email: "demo-aventura@example.com",
    },
    eventData: {
      eventType: "birthday",
      title: "¡El cumple de Mateo!",
      hosts: ["Mateo"],
      eventDate: "2027-10-17T16:00:00.000Z",
      rsvpDeadline: "2027-10-03T23:59:59.000Z",
      dressCode: "Disfraz favorito o ropa cómoda",
      musicUrl: SPIDERMAN_AUDIO,
      coverImage: "/assets/demos/cumple/aventura-cover.webp",
      cardBackgroundImage: "/assets/demos/cumple/aventura-card-bg.webp",
      galleryImages: [
        "/assets/demos/cumple/aventura-1.webp",
        "/assets/demos/cumple/aventura-2.webp",
        "/assets/demos/cumple/aventura-3.webp",
      ],
      welcomeMessage:
        "¡Te espero para vivir una aventura increíble y celebrar juntos!",
      cardPrice: 0,
    },
    locations: {
      party: {
        title: "Salón de Aventuras",
        address: "Av. Rafael Núñez 4000, Córdoba",
        mapUrl: "https://maps.google.com/?q=Av+Rafael+Nunez+4000+Cordoba",
        time: "16:00 hs",
      },
    },
    giftRegistry: {
      enabled: false,
      message: "",
      bankName: "",
      alias: "",
      cbu: "",
      holderName: "",
    },
  },
  {
    slug: "demo-princesas-cumple",
    templateId: "Festive",
    status: "active",
    isPaid: true,
    hostContact: {
      name: "Demo Princesas",
      whatsapp: "5493510000000",
      email: "demo-princesas@example.com",
    },
    eventData: {
      eventType: "birthday",
      title: "¡El cumple de Valentina!",
      hosts: ["Valentina"],
      eventDate: "2027-11-14T16:00:00.000Z",
      rsvpDeadline: "2027-10-31T23:59:59.000Z",
      dressCode: "Elegante o disfraz de cuento",
      musicUrl: PRINCESAS_AUDIO,
      coverImage: "/assets/demos/cumple/princesas-cover.webp",
      cardBackgroundImage: "/assets/demos/cumple/princesas-card-bg.webp",
      galleryImages: [
        "/assets/demos/cumple/princesas-1.webp",
        "/assets/demos/cumple/princesas-2.webp",
        "/assets/demos/cumple/princesas-3.webp",
      ],
      welcomeMessage:
        "¡Te invito a celebrar conmigo un día mágico lleno de alegría!",
      cardPrice: 0,
    },
    locations: {
      party: {
        title: "Salón Reino Mágico",
        address: "Av. Rafael Núñez 4200, Córdoba",
        mapUrl: "https://maps.google.com/?q=Av+Rafael+Nunez+4200+Cordoba",
        time: "16:00 hs",
      },
    },
    giftRegistry: {
      enabled: false,
      message: "",
      bankName: "",
      alias: "",
      cbu: "",
      holderName: "",
    },
  },
  {
    slug: "demo-party-cumple",
    templateId: "Party",
    status: "active",
    isPaid: true,
    hostContact: {
      name: "Demo Party",
      whatsapp: "5493510000000",
      email: "demo-party@example.com",
    },
    eventData: {
      eventType: "birthday",
      title: "¡Cumple de Franco!",
      hosts: ["Franco"],
      eventDate: "2027-02-20T21:00:00.000Z",
      rsvpDeadline: "2027-01-30T23:59:59.000Z",
      dressCode: "Libre / Fiesta",
      musicUrl: CUMPLEANOS_AUDIO,
      coverImage: "/assets/demos/cumple/party-cover.webp",
      galleryImages: [
        "/assets/demos/cumple/party-1.webp",
        "/assets/demos/cumple/party-2.webp",
        "/assets/demos/cumple/party-3.webp",
      ],
      welcomeMessage:
        "¡Vení a brindar, comer algo rico y bailar conmigo hasta tarde!",
      cardPrice: 0,
    },
    locations: {
      party: {
        title: "Terraza Güemes",
        address: "Belgrano 840, Córdoba",
        mapUrl: "https://maps.google.com/?q=Belgrano+840+Cordoba",
        time: "21:00 hs",
      },
    },
    giftRegistry: {
      enabled: false,
      message: "",
      bankName: "",
      alias: "",
      cbu: "",
      holderName: "",
    },
  },
  {
    slug: "demo-minimalist-cumple",
    templateId: "Minimalist",
    status: "active",
    isPaid: true,
    hostContact: {
      name: "Demo Cumple",
      whatsapp: "5493510000000",
      email: "demo-cumple@example.com",
    },
    eventData: {
      eventType: "birthday",
      title: "Cena por los 30 • Julieta",
      hosts: ["Julieta"],
      eventDate: "2027-08-14T20:30:00.000Z",
      rsvpDeadline: "2027-07-25T23:59:59.000Z",
      dressCode: "Smart casual",
      musicUrl: CUMPLEANOS_AUDIO,
      coverImage: "/assets/demos/cumple/minimalist-cover.webp",
      galleryImages: [
        "/assets/demos/cumple/minimalist-1.webp",
        "/assets/demos/cumple/minimalist-2.webp",
        "/assets/demos/cumple/minimalist-3.webp",
      ],
      welcomeMessage:
        "Una noche íntima para celebrar los 30 entre amigos y familia.",
      cardPrice: 0,
    },
    locations: {
      party: {
        title: "Bistró Cerro",
        address: "Av. Tejeda 4350, Córdoba",
        mapUrl: "https://maps.google.com/?q=Av+Tejeda+4350+Cordoba",
        time: "20:30 hs",
      },
    },
    giftRegistry: {
      enabled: true,
      message: "Si querés sumarte a un regalo grupal:",
      bankName: "Banco Nación",
      alias: "JULIETA.TREINTA.CENA",
      cbu: "0110000020000077889900",
      holderName: "Julieta",
    },
  },
];

async function run() {
  if (!process.env.MONGO_URI) {
    throw new Error("Falta MONGO_URI en el archivo .env");
  }
  const args = process.argv.slice(2);
  const musicOnly = args.includes("--music-only");
  const requestedSlugs = new Set(args.filter((arg) => arg !== "--music-only"));
  const demosToSeed = requestedSlugs.size
    ? DEMO_INVITATIONS.filter((item) => requestedSlugs.has(item.slug))
    : DEMO_INVITATIONS;

  if (requestedSlugs.size && demosToSeed.length !== requestedSlugs.size) {
    const seededSlugs = new Set(demosToSeed.map((item) => item.slug));
    const unknownSlugs = [...requestedSlugs].filter(
      (slug) => !seededSlugs.has(slug)
    );
    throw new Error(`Demos desconocidas: ${unknownSlugs.join(", ")}`);
  }

  await mongoose.connect(process.env.MONGO_URI);
  for (const item of demosToSeed) {
    if (musicOnly) {
      const updatedInvitation = await Invitation.findOneAndUpdate(
        { slug: item.slug },
        { $set: { "eventData.musicUrl": item.eventData.musicUrl } },
        { returnDocument: "after" }
      );
      if (!updatedInvitation) {
        throw new Error(`No se encontró el demo ${item.slug} para actualizar`);
      }
    } else {
      await Invitation.findOneAndUpdate(
        { slug: item.slug },
        { $set: { ...item, origin: "demo", orderStatus: "not_applicable" } },
        { upsert: true, new: true }
      );
    }
  }
  const message = musicOnly
    ? `${demosToSeed.length} demo(s) actualizado(s) solo con su música.`
    : `${demosToSeed.length} invitación(es) demo cargada(s) y actualizada(s) ok.`;
  console.log(message);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error("Error al cargar demos:", err);
  process.exit(1);
});