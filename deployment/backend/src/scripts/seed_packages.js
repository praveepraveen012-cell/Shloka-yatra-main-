import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function seedPackages() {
  console.log('Seeding official packages: Kailash Mansarovar, Dwaraka & Somnath, Kamakhya & Arunachal...');

  // 1. Package 1: Kailash Mansarovar Parikrama Yatra 2027
  const kailashPackage = await prisma.package.upsert({
    where: { packageId: 'kailash-mansarovar-2027' },
    update: {
      title: 'Kailash Mansarovar Parikrama Yatra 2027',
      slug: 'kailash-mansarovar-parikrama-yatra-2027',
      subtitle: 'Sacred Circumambulation & Lake Manasarovar Darshan',
      destination: 'Mount Kailash & Lake Manasarovar, Western Tibet',
      startDate: new Date('2027-05-09T00:00:00Z'),
      endDate: new Date('2027-08-25T00:00:00Z'),
      duration: '15 – 16 Days',
      description:
        'The ultimate sacred pilgrimage to Mount Kailash (Gang Rinpoche) and Lake Manasarovar in Western Tibet. Features three distinct travel approaches (Overland Bus, Kathmandu to Lhasa flight, and Dual flights to Lhasa and Ali/Pulan) with comprehensive acclimatisation, full 3-day 52 km Parikrama, and spiritual pooja.',
      startingPriceInr: 350000,
      pricingDetails: JSON.stringify({
        options: [
          {
            optionNumber: 1,
            code: 'bus-both-ways',
            name: 'Option 1: Classic Overland (Bus Both Ways)',
            duration: '15 Days',
            indianPrice: 350000,
            indianPriceLabel: '₹3,50,000 + 5% GST',
            foreignPrice: 425000,
            foreignPriceLabel: '₹4,25,000',
            foreignSupplementUsd: 0,
            foreignSupplementNote: 'No flight supplement',
          },
          {
            optionNumber: 2,
            code: 'flight-to-lhasa',
            name: 'Option 2: Fly to Lhasa, Continue by Road',
            duration: '16 Days',
            indianPrice: 437000,
            indianPriceLabel: '₹4,37,000 + 5% GST',
            foreignPrice: 425000,
            foreignPriceLabel: '₹4,25,000 + US$600',
            foreignSupplementUsd: 600,
            foreignSupplementNote: '+ US$600 flight sector supplement',
          },
          {
            optionNumber: 3,
            code: 'lhasa-ali-pulan',
            name: 'Option 3: Fly to Lhasa & Fly to Ali/Pulan',
            duration: '13 Days',
            indianPrice: 494000,
            indianPriceLabel: '₹4,94,000 + 5% GST',
            foreignPrice: 425000,
            foreignPriceLabel: '₹4,25,000 + US$1,200',
            foreignSupplementUsd: 1200,
            foreignSupplementNote: '+ US$1,200 dual flight sectors supplement',
          },
        ],
        depositInr: 25000,
        depositUsd: 250,
      }),
      taxConfig: JSON.stringify({
        gstPercentage: 5.0,
        taxRule: '5% GST applicable on Indian passport bookings. Foreign passport supplements charged in USD.',
      }),
      accommodation: JSON.stringify([
        { destination: 'Kathmandu', standard: '4-Star / 3-Star Hotel', nights: '3 Nights' },
        { destination: 'Nyalam & Saga', standard: 'Best available Tibetan guesthouse/lodge', nights: 'En route' },
        { destination: 'Lhasa & Shigatse (Options 2 & 3)', standard: 'Standard 4-Star / Tibetan Boutique Hotel', nights: '2 Nights' },
        { destination: 'Diraphuk & Zutulphuk (Parikrama)', standard: 'Dormitory-style guesthouse', nights: '2 Nights' },
      ]),
      dayItinerary: JSON.stringify({
        summary: 'Detailed day-by-day itineraries available for all 3 travel options across 13 to 16 days.',
      }),
      inclusions: JSON.stringify([
        'Tibet Travel Permit and Tibet/China visa fee',
        'Kathmandu sightseeing, Havan and Puja',
        'Accommodation in Kathmandu and route hotels/guesthouses',
        'Dormitory-style guesthouse accommodation at Diraphuk and Zutulphuk',
        'Pure vegetarian meals',
        'Ground transportation as per itinerary',
        'Professional Yatra leader and experienced support crew',
        'Medical support service',
        'Duffel bag, water bottle holder/hanger, rain poncho, fleece hat and sun cap',
        'Oxygen support',
        'Drinking water/mineral water',
        'Applicable flight sectors for Options 2 and 3',
      ]),
      exclusions: JSON.stringify([
        'International and domestic flights other than the sectors specifically included in the selected option',
        'Nepal visa fee, if applicable',
        'Medical and travel insurance, including evacuation cover',
        'Medical treatment expenses',
        'Horse and porter charges during Kailash Parikrama',
        'Extra hotel nights',
        'Hotel accommodation at Darchen when a participant does not continue the Parikrama and returns from Diraphuk',
        'Vehicle costs for early exit from the Parikrama',
        'Personal expenses',
        'Helicopter costs if separately required',
        'Additional costs caused by natural calamities, political disturbances, vehicle malfunction, flight cancellation or other unusual circumstances',
      ]),
      cancellationPolicy: JSON.stringify({
        terms: [
          '25% refund before 75 days from programme start.',
          '50% refund before 60 days.',
          'No refund before 30 days.',
          'No refund for no-show.',
          'No refund if a participant leaves the programme early.',
          'Online refunds through the same payment method or bank transfer, with processing up to four weeks.',
        ],
        notice: 'Thresholds and percentage progression flagged for client verification.',
      }),
      permitNotes: JSON.stringify([
        'China Group Visa and Tibet Travel Permit (TTB) arranged directly by Shloka Yatra in coordination with authorities.',
        'Pilgrims must submit clear passport scans valid for at least 6 months from travel date.',
        'Medical fitness certificate with SpO2 and resting pulse is required prior to departure.',
      ]),
      paymentTerms: JSON.stringify([
        'Registration amount: ₹25,000 or USD 250 (non-refundable deposit).',
        '50% payment to confirm the Yatra.',
        'Remaining 50% payable 30 days after the first payment.',
        'Registration deposit forms part of the initial booking payment.',
      ]),
      heroImage: '/assets/shlloka-yatra/images/sy_img_002.jpg',
      status: 'AVAILABLE',
      isFeatured: true,
    },
    create: {
      packageId: 'kailash-mansarovar-2027',
      title: 'Kailash Mansarovar Parikrama Yatra 2027',
      slug: 'kailash-mansarovar-parikrama-yatra-2027',
      subtitle: 'Sacred Circumambulation & Lake Manasarovar Darshan',
      destination: 'Mount Kailash & Lake Manasarovar, Western Tibet',
      startDate: new Date('2027-05-09T00:00:00Z'),
      endDate: new Date('2027-08-25T00:00:00Z'),
      duration: '15 – 16 Days',
      description:
        'The ultimate sacred pilgrimage to Mount Kailash (Gang Rinpoche) and Lake Manasarovar in Western Tibet. Features three distinct travel approaches (Overland Bus, Kathmandu to Lhasa flight, and Dual flights to Lhasa and Ali/Pulan) with comprehensive acclimatisation, full 3-day 52 km Parikrama, and spiritual pooja.',
      startingPriceInr: 350000,
      pricingDetails: JSON.stringify({
        options: [
          {
            optionNumber: 1,
            code: 'bus-both-ways',
            name: 'Option 1: Classic Overland (Bus Both Ways)',
            duration: '15 Days',
            indianPrice: 350000,
            indianPriceLabel: '₹3,50,000 + 5% GST',
            foreignPrice: 425000,
            foreignPriceLabel: '₹4,25,000',
            foreignSupplementUsd: 0,
            foreignSupplementNote: 'No flight supplement',
          },
          {
            optionNumber: 2,
            code: 'flight-to-lhasa',
            name: 'Option 2: Fly to Lhasa, Continue by Road',
            duration: '16 Days',
            indianPrice: 437000,
            indianPriceLabel: '₹4,37,000 + 5% GST',
            foreignPrice: 425000,
            foreignPriceLabel: '₹4,25,000 + US$600',
            foreignSupplementUsd: 600,
            foreignSupplementNote: '+ US$600 flight sector supplement',
          },
          {
            optionNumber: 3,
            code: 'lhasa-ali-pulan',
            name: 'Option 3: Fly to Lhasa & Fly to Ali/Pulan',
            duration: '13 Days',
            indianPrice: 494000,
            indianPriceLabel: '₹4,94,000 + 5% GST',
            foreignPrice: 425000,
            foreignPriceLabel: '₹4,25,000 + US$1,200',
            foreignSupplementUsd: 1200,
            foreignSupplementNote: '+ US$1,200 dual flight sectors supplement',
          },
        ],
        depositInr: 25000,
        depositUsd: 250,
      }),
      taxConfig: JSON.stringify({
        gstPercentage: 5.0,
        taxRule: '5% GST applicable on Indian passport bookings. Foreign passport supplements charged in USD.',
      }),
      accommodation: JSON.stringify([
        { destination: 'Kathmandu', standard: '4-Star / 3-Star Hotel', nights: '3 Nights' },
        { destination: 'Nyalam & Saga', standard: 'Best available Tibetan guesthouse/lodge', nights: 'En route' },
        { destination: 'Lhasa & Shigatse (Options 2 & 3)', standard: 'Standard 4-Star / Tibetan Boutique Hotel', nights: '2 Nights' },
        { destination: 'Diraphuk & Zutulphuk (Parikrama)', standard: 'Dormitory-style guesthouse', nights: '2 Nights' },
      ]),
      dayItinerary: JSON.stringify({
        summary: 'Detailed day-by-day itineraries available for all 3 travel options across 13 to 16 days.',
      }),
      inclusions: JSON.stringify([
        'Tibet Travel Permit and Tibet/China visa fee',
        'Kathmandu sightseeing, Havan and Puja',
        'Accommodation in Kathmandu and route hotels/guesthouses',
        'Dormitory-style guesthouse accommodation at Diraphuk and Zutulphuk',
        'Pure vegetarian meals',
        'Ground transportation as per itinerary',
        'Professional Yatra leader and experienced support crew',
        'Medical support service',
        'Duffel bag, water bottle holder/hanger, rain poncho, fleece hat and sun cap',
        'Oxygen support',
        'Drinking water/mineral water',
        'Applicable flight sectors for Options 2 and 3',
      ]),
      exclusions: JSON.stringify([
        'International and domestic flights other than the sectors specifically included in the selected option',
        'Nepal visa fee, if applicable',
        'Medical and travel insurance, including evacuation cover',
        'Medical treatment expenses',
        'Horse and porter charges during Kailash Parikrama',
        'Extra hotel nights',
        'Hotel accommodation at Darchen when a participant does not continue the Parikrama and returns from Diraphuk',
        'Vehicle costs for early exit from the Parikrama',
        'Personal expenses',
        'Helicopter costs if separately required',
        'Additional costs caused by natural calamities, political disturbances, vehicle malfunction, flight cancellation or other unusual circumstances',
      ]),
      cancellationPolicy: JSON.stringify({
        terms: [
          '25% refund before 75 days from programme start.',
          '50% refund before 60 days.',
          'No refund before 30 days.',
          'No refund for no-show.',
          'No refund if a participant leaves the programme early.',
          'Online refunds through the same payment method or bank transfer, with processing up to four weeks.',
        ],
        notice: 'Thresholds and percentage progression flagged for client verification.',
      }),
      permitNotes: JSON.stringify([
        'China Group Visa and Tibet Travel Permit (TTB) arranged directly by Shloka Yatra in coordination with authorities.',
        'Pilgrims must submit clear passport scans valid for at least 6 months from travel date.',
        'Medical fitness certificate with SpO2 and resting pulse is required prior to departure.',
      ]),
      paymentTerms: JSON.stringify([
        'Registration amount: ₹25,000 or USD 250 (non-refundable deposit).',
        '50% payment to confirm the Yatra.',
        'Remaining 50% payable 30 days after the first payment.',
        'Registration deposit forms part of the initial booking payment.',
      ]),
      heroImage: '/assets/shlloka-yatra/images/sy_img_002.jpg',
      status: 'AVAILABLE',
      isFeatured: true,
    },
  });

  // 2. Package 2: Dwarakadhish & Somnath Yatra
  const dwarakaPackage = await prisma.package.upsert({
    where: { packageId: 'dwaraka-somnath-2027' },
    update: {
      title: 'Dwarakadhish & Somnath Yatra',
      slug: 'dwaraka-somnath-yatra-2027',
      subtitle: 'Dwarka, Somnath Jyotirlinga, Sudarshan Setu & Jamnagar Retreat',
      destination: 'Dwarka, Somnath, Porbandar & Jamnagar, Gujarat',
      startDate: new Date('2027-01-10T00:00:00Z'),
      endDate: new Date('2027-01-15T00:00:00Z'),
      duration: '6 Days / 5 Nights',
      description:
        'A sacred and scenic 6-day pilgrimage across Gujarat covering the sacred Dwarkadhish Temple, Nageshwar Jyotirlinga, Bet Dwarka across the breathtaking Sudarshan Setu bridge, Kirti Mandir in Porbandar, the legendary Somnath Jyotirlinga by the Arabian Sea with evening Sound & Light Show, Bhalka Tirth, Triveni Sangam, and historic Jamnagar.',
      startingPriceInr: 66000,
      pricingDetails: JSON.stringify({
        occupancy: 'Double sharing',
        pricePerPerson: 66000,
        priceLabel: '₹66,000 per person (Double sharing)',
        depositRequired: 25000,
      }),
      taxConfig: JSON.stringify({
        gstPercentage: 0,
        note: 'Tax treatment pending client confirmation.',
      }),
      accommodation: JSON.stringify([
        {
          dates: '10th – 12th Jan 2027',
          hotel: 'Dwarka Pride Elite Dwarka, near Gomti Ghat',
          rating: '4 Star',
          nights: 2,
        },
        {
          dates: '12th – 14th Jan 2027',
          hotel: 'Somnath Lords Inn Somnath',
          rating: '4 Star',
          nights: 2,
        },
        {
          dates: '14th – 15th Jan 2027',
          hotel: 'Jamnagar Lemon Tree Hotel Jamnagar',
          rating: '4 Star',
          nights: 1,
        },
      ]),
      dayItinerary: JSON.stringify([
        {
          day: 1,
          date: '10th Jan 2027 (Sunday)',
          title: 'Arrival Jamnagar to Dwarka & Evening Gomti Ghat Walk',
          desc: 'Pick-up from Jamnagar Airport and drive to Dwarka (about 2½ hrs). Check in and freshen up. Evening aarti at Dwarkadhish Temple and a walk along Gomti Ghat.',
        },
        {
          day: 2,
          date: '11th Jan 2027 (Monday)',
          title: 'Nageshwar Jyotirlinga, Bet Dwarka & Shivrajpur Beach Sunset',
          desc: 'Breakfast. Visit Nageshwar Jyotirlinga, Gopi Talav and Bet Dwarka across the Sudarshan Setu bridge, then Rukmini Devi Temple. Sunset at Shivrajpur Blue Flag beach.',
        },
        {
          day: 3,
          date: '12th Jan 2027 (Tuesday)',
          title: 'Coastal Drive via Porbandar to Somnath & Sound & Light Show',
          desc: 'Breakfast and check out. Coastal drive to Somnath with a stop at Kirti Mandir, Porbandar – Gandhiji’s birthplace (about 5 hrs in all). Evening aarti at Somnath Jyotirlinga and the Sound & Light Show by the sea.',
        },
        {
          day: 4,
          date: '13th Jan 2027 (Wednesday)',
          title: 'Bhalka Tirth, Triveni Sangam & Somnath Promenade',
          desc: 'After breakfast visit Bhalka Tirth, Triveni Sangam, Gita Mandir and the Panch Pandav caves. Afternoon at leisure; evening walk on the Somnath promenade.',
        },
        {
          day: 5,
          date: '14th Jan 2027 (Thursday)',
          title: 'Somnath to Jamnagar, Lakhota Lake & Bala Hanuman Ram Dhun',
          desc: 'Breakfast and check out. Comfortable drive to Jamnagar (about 5 hrs, with a lunch break). Check in, then evening at Lakhota Lake and Bala Hanuman Temple, known for its non-stop Ram Dhun chanting.',
        },
        {
          day: 6,
          date: '15th Jan 2027 (Friday)',
          title: 'Jamnagar Bandhani Shopping & Airport Drop',
          desc: 'Breakfast and check out. Free time for shopping for Jamnagar bandhani, then drop at Jamnagar Airport.',
        },
      ]),
      inclusions: JSON.stringify([
        '5 nights in the hotels listed, with daily breakfast and dinner',
        'Private Force Urbania (captain seats) with driver for pick-up and drop-off services From Jamnagar airport, as well as comfortable transfers between all sightseeing destinations and locations.',
        'English / Hindi-speaking tour guide for all 6 days',
        'All sightseeing as per itinerary',
        'Somnath Sound & Light Show tickets',
        'Bet Dwarka and temple visits as per itinerary',
        'Lunch while travelling in Some restaurants',
      ]),
      exclusions: JSON.stringify([
        'Airfare',
        'Travel insurance',
        'Anything not mentioned under inclusions',
        'Please carry an original photo ID for hotel check-in and temple visits.',
      ]),
      cancellationPolicy: JSON.stringify({
        terms: [
          'a) 50% refund before 60 days from the start of the program.',
          'b) No refund before 30 days from the start of the program.',
          'c) If you are unable to attend the program there will be no refunds and no re-registration for this.',
          'd) In case if you leave the program for any reason there will be no refund. This will be considered as a cancellation of your registration.',
          'e) For online payments, a refund will be made by the same mode of payment, i.e, via Google pay (QR Code) / NEFT / IMPS / bank account. The money will be credited to the respective bank account. Please allow us up to 4 weeks to process the refund.',
          'f) There will not be any refund for a no-show.',
        ],
      }),
      permitNotes: JSON.stringify([
        'Original government photo ID (Aadhaar Card, Passport, Voter ID) is required for hotel check-ins and temple entry gates.',
      ]),
      paymentTerms: JSON.stringify({
        bankDetails: {
          accountNo: '201037169009',
          accountName: 'Shlloka Yatra Private Limited',
          ifsc: 'INDB0000672',
          accountType: 'Current account',
          bank: 'IndusInd Bank',
        },
        notice: 'Please ensure all payment is done and confirmation received. Travel plans for the retreat are to be finalized after confirmation of your participation in the program.',
        helpline: '+91 6366852888 / Volunteers@shlloka.com',
      }),
      heroImage: '/assets/shlloka-yatra/images/sy_img_001.jpg',
      status: 'AVAILABLE',
      isFeatured: true,
    },
    create: {
      packageId: 'dwaraka-somnath-2027',
      title: 'Dwarakadhish & Somnath Yatra',
      slug: 'dwaraka-somnath-yatra-2027',
      subtitle: 'Dwarka, Somnath Jyotirlinga, Sudarshan Setu & Jamnagar Retreat',
      destination: 'Dwarka, Somnath, Porbandar & Jamnagar, Gujarat',
      startDate: new Date('2027-01-10T00:00:00Z'),
      endDate: new Date('2027-01-15T00:00:00Z'),
      duration: '6 Days / 5 Nights',
      description:
        'A sacred and scenic 6-day pilgrimage across Gujarat covering the sacred Dwarkadhish Temple, Nageshwar Jyotirlinga, Bet Dwarka across the breathtaking Sudarshan Setu bridge, Kirti Mandir in Porbandar, the legendary Somnath Jyotirlinga by the Arabian Sea with evening Sound & Light Show, Bhalka Tirth, Triveni Sangam, and historic Jamnagar.',
      startingPriceInr: 66000,
      pricingDetails: JSON.stringify({
        occupancy: 'Double sharing',
        pricePerPerson: 66000,
        priceLabel: '₹66,000 per person (Double sharing)',
        depositRequired: 25000,
      }),
      taxConfig: JSON.stringify({
        gstPercentage: 0,
        note: 'Tax treatment pending client confirmation.',
      }),
      accommodation: JSON.stringify([
        {
          dates: '10th – 12th Jan 2027',
          hotel: 'Dwarka Pride Elite Dwarka, near Gomti Ghat',
          rating: '4 Star',
          nights: 2,
        },
        {
          dates: '12th – 14th Jan 2027',
          hotel: 'Somnath Lords Inn Somnath',
          rating: '4 Star',
          nights: 2,
        },
        {
          dates: '14th – 15th Jan 2027',
          hotel: 'Jamnagar Lemon Tree Hotel Jamnagar',
          rating: '4 Star',
          nights: 1,
        },
      ]),
      dayItinerary: JSON.stringify([
        {
          day: 1,
          date: '10th Jan 2027 (Sunday)',
          title: 'Arrival Jamnagar to Dwarka & Evening Gomti Ghat Walk',
          desc: 'Pick-up from Jamnagar Airport and drive to Dwarka (about 2½ hrs). Check in and freshen up. Evening aarti at Dwarkadhish Temple and a walk along Gomti Ghat.',
        },
        {
          day: 2,
          date: '11th Jan 2027 (Monday)',
          title: 'Nageshwar Jyotirlinga, Bet Dwarka & Shivrajpur Beach Sunset',
          desc: 'Breakfast. Visit Nageshwar Jyotirlinga, Gopi Talav and Bet Dwarka across the Sudarshan Setu bridge, then Rukmini Devi Temple. Sunset at Shivrajpur Blue Flag beach.',
        },
        {
          day: 3,
          date: '12th Jan 2027 (Tuesday)',
          title: 'Coastal Drive via Porbandar to Somnath & Sound & Light Show',
          desc: 'Breakfast and check out. Coastal drive to Somnath with a stop at Kirti Mandir, Porbandar – Gandhiji’s birthplace (about 5 hrs in all). Evening aarti at Somnath Jyotirlinga and the Sound & Light Show by the sea.',
        },
        {
          day: 4,
          date: '13th Jan 2027 (Wednesday)',
          title: 'Bhalka Tirth, Triveni Sangam & Somnath Promenade',
          desc: 'After breakfast visit Bhalka Tirth, Triveni Sangam, Gita Mandir and the Panch Pandav caves. Afternoon at leisure; evening walk on the Somnath promenade.',
        },
        {
          day: 5,
          date: '14th Jan 2027 (Thursday)',
          title: 'Somnath to Jamnagar, Lakhota Lake & Bala Hanuman Ram Dhun',
          desc: 'Breakfast and check out. Comfortable drive to Jamnagar (about 5 hrs, with a lunch break). Check in, then evening at Lakhota Lake and Bala Hanuman Temple, known for its non-stop Ram Dhun chanting.',
        },
        {
          day: 6,
          date: '15th Jan 2027 (Friday)',
          title: 'Jamnagar Bandhani Shopping & Airport Drop',
          desc: 'Breakfast and check out. Free time for shopping for Jamnagar bandhani, then drop at Jamnagar Airport.',
        },
      ]),
      inclusions: JSON.stringify([
        '5 nights in the hotels listed, with daily breakfast and dinner',
        'Private Force Urbania (captain seats) with driver for pick-up and drop-off services From Jamnagar airport, as well as comfortable transfers between all sightseeing destinations and locations.',
        'English / Hindi-speaking tour guide for all 6 days',
        'All sightseeing as per itinerary',
        'Somnath Sound & Light Show tickets',
        'Bet Dwarka and temple visits as per itinerary',
        'Lunch while travelling in Some restaurants',
      ]),
      exclusions: JSON.stringify([
        'Airfare',
        'Travel insurance',
        'Anything not mentioned under inclusions',
        'Please carry an original photo ID for hotel check-in and temple visits.',
      ]),
      cancellationPolicy: JSON.stringify({
        terms: [
          'a) 50% refund before 60 days from the start of the program.',
          'b) No refund before 30 days from the start of the program.',
          'c) If you are unable to attend the program there will be no refunds and no re-registration for this.',
          'd) In case if you leave the program for any reason there will be no refund. This will be considered as a cancellation of your registration.',
          'e) For online payments, a refund will be made by the same mode of payment, i.e, via Google pay (QR Code) / NEFT / IMPS / bank account. The money will be credited to the respective bank account. Please allow us up to 4 weeks to process the refund.',
          'f) There will not be any refund for a no-show.',
        ],
      }),
      permitNotes: JSON.stringify([
        'Original government photo ID (Aadhaar Card, Passport, Voter ID) is required for hotel check-ins and temple entry gates.',
      ]),
      paymentTerms: JSON.stringify({
        bankDetails: {
          accountNo: '201037169009',
          accountName: 'Shlloka Yatra Private Limited',
          ifsc: 'INDB0000672',
          accountType: 'Current account',
          bank: 'IndusInd Bank',
        },
        notice: 'Please ensure all payment is done and confirmation received. Travel plans for the retreat are to be finalized after confirmation of your participation in the program.',
        helpline: '+91 6366852888 / Volunteers@shlloka.com',
      }),
      heroImage: '/assets/shlloka-yatra/images/sy_img_001.jpg',
      status: 'AVAILABLE',
      isFeatured: true,
    },
  });

  // 3. Package 3: Kamakhya & Arunachal
  const kamakhyaPackage = await prisma.package.upsert({
    where: { packageId: 'kamakhya-arunachal-2027' },
    update: {
      title: 'Kamakhya & Arunachal',
      slug: 'kamakhya-arunachal-yatra-2027',
      subtitle: 'Guwahati, Tezpur, Dirang, Chug Valley, Tawang & Bumla Pass',
      destination: 'Guwahati, Tezpur, Dirang, Tawang & Bumla Pass, Northeast India',
      startDate: new Date('2027-02-20T00:00:00Z'),
      endDate: new Date('2027-02-28T00:00:00Z'),
      duration: '9 Days',
      description:
        'An extraordinary 9-day spiritual and mountain expedition through Assam and Arunachal Pradesh. Commencing with holy Kamakhya Temple darshan atop Nilachal Hill, passing scenic tea gardens and river dolphins in the Brahmaputra, experiencing authentic Monpa hospitality and farm-to-table cuisine in Chug Valley, exploring Tawang Monastery, and ascending to the majestic Indo-China frontier at Bumla Pass (15,200 ft) escorted by the Indian Army.',
      startingPriceInr: 86000,
      pricingDetails: JSON.stringify({
        twinOccupancy: 86000,
        twinPriceLabel: '₹86,000 per person (Twin Occupancy)',
        singleOccupancy: 140000,
        singlePriceLabel: '₹1,40,000 (Single Occupancy)',
        depositRequired: 25000,
      }),
      taxConfig: JSON.stringify({
        gstPercentage: 0,
        note: 'Tax treatment pending client confirmation.',
      }),
      accommodation: JSON.stringify([
        { destination: 'Guwahati', hotel: 'Hotel Ratnamouli / Similar' },
        { destination: 'Tezpur', hotel: 'The Greenwood Hotel / Similar' },
        { destination: 'Dirang', hotel: 'Pemaling Lords Inn' },
        { destination: 'Tawang', hotel: 'Hotel Yangzom' },
        { destination: 'Bhalukpong', hotel: 'Standard Hotel (Pending Client Clarification on Day 7 Overnight)' },
      ]),
      dayItinerary: JSON.stringify([
        {
          day: 1,
          date: '20th Feb 2027',
          title: 'Arrival in Guwahati, Kamakhya Darshan & Leisure',
          desc: 'Arrival at Guwahati Airport, check in and post lunch visit to the renowned Kamakhya Temple (Optional), perched atop Nilachal Hill. Sacred site dedicated to goddess Kamakhya. Evening at leisure. Overnight Guwahati.',
          highlights: ['Warm welcome at Guwahati Airport', 'Visit Kamakhya Temple (Optional)', 'Evening at leisure in Guwahati', 'Night stay at Guwahati'],
        },
        {
          day: 2,
          date: '21st Feb 2027',
          title: 'Guwahati to Tezpur (190 km) via Dolphin Point & Maha Mrityunjay Mandir',
          desc: 'Start your day with breakfast in Guwahati before embarking on a scenic journey to Tezpur. Along the way, enjoy a stop at Dolphin Point in the Brahmaputra river. Visit the majestic Maha Mrityunjay Mandir. Check into hotel with evening at leisure.',
          highlights: ['Dolphin Point', 'Maha Mrityunjay Mandir', 'Evening at Leisure in Tezpur', 'Night Stay at Tezpur (190 km)'],
        },
        {
          day: 3,
          date: '22nd Feb 2027',
          title: 'Tezpur to Dirang (195 km) via Green Tea Estates & Orchid Research Centre',
          desc: 'Early breakfast and drive towards Dirang. Sightings of lush green Assam tea estates. Visit Orchid Research Centre in Tipi, picturesque waterfalls, and the serene Nag Mandir nestled in nature. Arrive in Dirang by evening.',
          highlights: ['Green tea estates', 'Orchid Research Centre Tipi', 'Beautiful waterfalls', 'Nag Mandir', 'Drop to Dirang Hotel (195 km)'],
        },
        {
          day: 4,
          date: '23rd Feb 2027',
          title: 'Dirang to Chug Valley & Onward to Tawang (150 km)',
          desc: 'Visit beautiful Chug Valley surrounded by mountain landscapes and traditional village life. Enjoy a farm-to-table meal and authentic local cuisine. Continue scenic mountain journey towards Tawang.',
          highlights: ['Chug Valley Tour', 'Farm-to-Table Meal', 'Local Culinary Experience', 'Scenic Mountain Drive', 'Tawang Hotel Drop (150 km)'],
        },
        {
          day: 5,
          date: '24th Feb 2027',
          title: 'Tawang to Bumla Pass (Indo-China Border), PT Tso & Madhuri Lake (70 km round-trip)',
          desc: 'High mountain adventure to Bumla Pass on the Indo-China border with special Indian Army permit. Escorted to Tibetan border. Visit serene PT Tso Lake and picturesque Madhuri Lake (named after Madhuri Dixit). Private local SUV included in package.',
          highlights: ['Bumla Pass (15,200 ft)', 'PT Tso Lake', 'Madhuri Lake', 'Private Local SUV Included', 'Night stay at Tawang'],
        },
        {
          day: 6,
          date: '25th Feb 2027',
          title: 'Tawang Cultural Sightseeing (70 km)',
          desc: 'Visit iconic Tawang Monastery (largest monastery in India and center of Tibetan Buddhism). Serene Buddha Statue, War Memorial honoring brave soldiers, and Sixth Dalai Lama Gompa.',
          highlights: ['Tawang Monastery', 'Buddha Statue', 'War Memorial', 'Sixth Dalai Lama Gompa', 'Night stay at Tawang'],
        },
        {
          day: 7,
          date: '26th Feb 2027',
          title: 'Tawang to Dirang / Bhalukpong (157 km) via Sela Pass & Sela Lake',
          desc: 'Drive across breathtaking Sela Pass with stop at picturesque Sela Lake. Visit Jang Waterfall, Nyukmadung War Memorial, natural hot springs of Dirang, and Sangti Valley if time permits. Note: Brochure states overnight at Bhalukpong.',
          highlights: ['Sela Pass', 'Sela Lake', 'Jang Waterfall', 'Nyukmadung War Memorial', 'Dirang Hot Spring', 'Sangti Valley (If time permits)'],
        },
        {
          day: 8,
          date: '27th Feb 2027',
          title: 'Dirang to Tezpur (190 km) via Bomdila Upper & Lower Gompas',
          desc: 'Morning departure towards Tezpur. Explore Upper and Lower Gompa near Bomdila, two serene Buddhist monasteries. Arrive in vibrant Tezpur for a relaxing evening.',
          highlights: ['Bomdila Upper & Lower Gompas', 'Scenic Himalayan Descent', 'Evening in Tezpur', 'Night stay at Tezpur (190 km)'],
        },
        {
          day: 9,
          date: '28th Feb 2027',
          title: 'Tezpur to Guwahati Airport Departure (190 km)',
          desc: 'Begin final journey from Tezpur to Guwahati Airport, soaking in the beauty of Assam one last time before departing for onward journey.',
          highlights: ['Tezpur to Guwahati Departure (190 km)', 'Assam scenic drive', 'Guwahati Airport drop'],
        },
      ]),
      inclusions: JSON.stringify([
        '1. Accommodation',
        '2. Meal as per Meal plan',
        '3. Local SUV Transport to Bumla Pass',
        '4. Inner Line Permit',
        '5. Farm to Table Meal',
        '6. Local Guide at Chug Valley',
        '7. Entry Fee in Chug Valley',
        '8. Kamakhya Darshan',
      ]),
      exclusions: JSON.stringify([
        '1. Personal Expenses such as Laundry.',
        '2. Any cost arising due to natural calamities like, landslides, road blockage, political disturbances, etc (to be borne by the client, which is directly payable on the spot)',
        '3. Insurance.',
        '4. Anything which is not mentioned in the inclusion.',
      ]),
      permitNotes: JSON.stringify([
        'For Arunachal Pradesh: Inner Line Permit (ILP) is mandatory for Indian tourists to enter Arunachal Pradesh. Valid Photo ID (such as Aadhaar Card) and 2 passport-sized photographs required (10 official working days processing).',
        'For Foreigners: Protected Area Permit (PAP) is required to enter Arunachal Pradesh.',
        'For Bumla Pass Permit: Special permit from the Indian Army required. Address ID proof + 2 passport photos. Only permitted local registered SUVs allowed (max 6 persons per SUV).',
        'Permit approval and border zone access remain subject to prevailing military and government guidelines.',
      ]),
      cancellationPolicy: JSON.stringify({
        terms: [
          'a) 50% refund before 75 days from the start of the program.',
          'b) 25% refund before 45 days from the start of the program.',
          'c) No refund before 30 days from the start of the program.',
          'd) If you are unable to attend the program there will be no refunds and no re-registration for this.',
          'e) In case if you leave the program for any reason there will be no refund. This will be considered as a cancellation of your registration.',
          'f) For online payments, a refund will be made by the same mode of payment, i.e, via Google pay (QR Code) / NEFT / IMPS / bank account. The money will be credited to the respective bank account. Please allow us up to 4 weeks to process the refund.',
          'g) There will not be any refund for a no-show.',
        ],
      }),
      paymentTerms: JSON.stringify({
        bankDetails: {
          accountNo: '201037169009',
          accountName: 'Shlloka Yatra Private Limited',
          ifsc: 'INDB0000672',
          accountType: 'Current account',
          bank: 'IndusInd Bank',
        },
        notice: 'Please ensure all payment is done and confirmation received. Travel plans for the retreat are to be finalized after confirmation of your participation in the program.',
        helpline: '+91 6366852888 / Volunteers@shlloka.com',
      }),
      heroImage: '/assets/shlloka-yatra/images/sy_img_005.jpg',
      status: 'AVAILABLE',
      isFeatured: true,
    },
    create: {
      packageId: 'kamakhya-arunachal-2027',
      title: 'Kamakhya & Arunachal',
      slug: 'kamakhya-arunachal-yatra-2027',
      subtitle: 'Guwahati, Tezpur, Dirang, Chug Valley, Tawang & Bumla Pass',
      destination: 'Guwahati, Tezpur, Dirang, Tawang & Bumla Pass, Northeast India',
      startDate: new Date('2027-02-20T00:00:00Z'),
      endDate: new Date('2027-02-28T00:00:00Z'),
      duration: '9 Days',
      description:
        'An extraordinary 9-day spiritual and mountain expedition through Assam and Arunachal Pradesh. Commencing with holy Kamakhya Temple darshan atop Nilachal Hill, passing scenic tea gardens and river dolphins in the Brahmaputra, experiencing authentic Monpa hospitality and farm-to-table cuisine in Chug Valley, exploring Tawang Monastery, and ascending to the majestic Indo-China frontier at Bumla Pass (15,200 ft) escorted by the Indian Army.',
      startingPriceInr: 86000,
      pricingDetails: JSON.stringify({
        twinOccupancy: 86000,
        twinPriceLabel: '₹86,000 per person (Twin Occupancy)',
        singleOccupancy: 140000,
        singlePriceLabel: '₹1,40,000 (Single Occupancy)',
        depositRequired: 25000,
      }),
      taxConfig: JSON.stringify({
        gstPercentage: 0,
        note: 'Tax treatment pending client confirmation.',
      }),
      accommodation: JSON.stringify([
        { destination: 'Guwahati', hotel: 'Hotel Ratnamouli / Similar' },
        { destination: 'Tezpur', hotel: 'The Greenwood Hotel / Similar' },
        { destination: 'Dirang', hotel: 'Pemaling Lords Inn' },
        { destination: 'Tawang', hotel: 'Hotel Yangzom' },
        { destination: 'Bhalukpong', hotel: 'Standard Hotel (Pending Client Clarification on Day 7 Overnight)' },
      ]),
      dayItinerary: JSON.stringify([
        {
          day: 1,
          date: '20th Feb 2027',
          title: 'Arrival in Guwahati, Kamakhya Darshan & Leisure',
          desc: 'Arrival at Guwahati Airport, check in and post lunch visit to the renowned Kamakhya Temple (Optional), perched atop Nilachal Hill. Sacred site dedicated to goddess Kamakhya. Evening at leisure. Overnight Guwahati.',
          highlights: ['Warm welcome at Guwahati Airport', 'Visit Kamakhya Temple (Optional)', 'Evening at leisure in Guwahati', 'Night stay at Guwahati'],
        },
        {
          day: 2,
          date: '21st Feb 2027',
          title: 'Guwahati to Tezpur (190 km) via Dolphin Point & Maha Mrityunjay Mandir',
          desc: 'Start your day with breakfast in Guwahati before embarking on a scenic journey to Tezpur. Along the way, enjoy a stop at Dolphin Point in the Brahmaputra river. Visit the majestic Maha Mrityunjay Mandir. Check into hotel with evening at leisure.',
          highlights: ['Dolphin Point', 'Maha Mrityunjay Mandir', 'Evening at Leisure in Tezpur', 'Night Stay at Tezpur (190 km)'],
        },
        {
          day: 3,
          date: '22nd Feb 2027',
          title: 'Tezpur to Dirang (195 km) via Green Tea Estates & Orchid Research Centre',
          desc: 'Early breakfast and drive towards Dirang. Sightings of lush green Assam tea estates. Visit Orchid Research Centre in Tipi, picturesque waterfalls, and the serene Nag Mandir nestled in nature. Arrive in Dirang by evening.',
          highlights: ['Green tea estates', 'Orchid Research Centre Tipi', 'Beautiful waterfalls', 'Nag Mandir', 'Drop to Dirang Hotel (195 km)'],
        },
        {
          day: 4,
          date: '23rd Feb 2027',
          title: 'Dirang to Chug Valley & Onward to Tawang (150 km)',
          desc: 'Visit beautiful Chug Valley surrounded by mountain landscapes and traditional village life. Enjoy a farm-to-table meal and authentic local cuisine. Continue scenic mountain journey towards Tawang.',
          highlights: ['Chug Valley Tour', 'Farm-to-Table Meal', 'Local Culinary Experience', 'Scenic Mountain Drive', 'Tawang Hotel Drop (150 km)'],
        },
        {
          day: 5,
          date: '24th Feb 2027',
          title: 'Tawang to Bumla Pass (Indo-China Border), PT Tso & Madhuri Lake (70 km round-trip)',
          desc: 'High mountain adventure to Bumla Pass on the Indo-China border with special Indian Army permit. Escorted to Tibetan border. Visit serene PT Tso Lake and picturesque Madhuri Lake (named after Madhuri Dixit). Private local SUV included in package.',
          highlights: ['Bumla Pass (15,200 ft)', 'PT Tso Lake', 'Madhuri Lake', 'Private Local SUV Included', 'Night stay at Tawang'],
        },
        {
          day: 6,
          date: '25th Feb 2027',
          title: 'Tawang Cultural Sightseeing (70 km)',
          desc: 'Visit iconic Tawang Monastery (largest monastery in India and center of Tibetan Buddhism). Serene Buddha Statue, War Memorial honoring brave soldiers, and Sixth Dalai Lama Gompa.',
          highlights: ['Tawang Monastery', 'Buddha Statue', 'War Memorial', 'Sixth Dalai Lama Gompa', 'Night stay at Tawang'],
        },
        {
          day: 7,
          date: '26th Feb 2027',
          title: 'Tawang to Dirang / Bhalukpong (157 km) via Sela Pass & Sela Lake',
          desc: 'Drive across breathtaking Sela Pass with stop at picturesque Sela Lake. Visit Jang Waterfall, Nyukmadung War Memorial, natural hot springs of Dirang, and Sangti Valley if time permits. Note: Brochure states overnight at Bhalukpong.',
          highlights: ['Sela Pass', 'Sela Lake', 'Jang Waterfall', 'Nyukmadung War Memorial', 'Dirang Hot Spring', 'Sangti Valley (If time permits)'],
        },
        {
          day: 8,
          date: '27th Feb 2027',
          title: 'Dirang to Tezpur (190 km) via Bomdila Upper & Lower Gompas',
          desc: 'Morning departure towards Tezpur. Explore Upper and Lower Gompa near Bomdila, two serene Buddhist monasteries. Arrive in vibrant Tezpur for a relaxing evening.',
          highlights: ['Bomdila Upper & Lower Gompas', 'Scenic Himalayan Descent', 'Evening in Tezpur', 'Night stay at Tezpur (190 km)'],
        },
        {
          day: 9,
          date: '28th Feb 2027',
          title: 'Tezpur to Guwahati Airport Departure (190 km)',
          desc: 'Begin final journey from Tezpur to Guwahati Airport, soaking in the beauty of Assam one last time before departing for onward journey.',
          highlights: ['Tezpur to Guwahati Departure (190 km)', 'Assam scenic drive', 'Guwahati Airport drop'],
        },
      ]),
      inclusions: JSON.stringify([
        '1. Accommodation',
        '2. Meal as per Meal plan',
        '3. Local SUV Transport to Bumla Pass',
        '4. Inner Line Permit',
        '5. Farm to Table Meal',
        '6. Local Guide at Chug Valley',
        '7. Entry Fee in Chug Valley',
        '8. Kamakhya Darshan',
      ]),
      exclusions: JSON.stringify([
        '1. Personal Expenses such as Laundry.',
        '2. Any cost arising due to natural calamities like, landslides, road blockage, political disturbances, etc (to be borne by the client, which is directly payable on the spot)',
        '3. Insurance.',
        '4. Anything which is not mentioned in the inclusion.',
      ]),
      permitNotes: JSON.stringify([
        'For Arunachal Pradesh: Inner Line Permit (ILP) is mandatory for Indian tourists to enter Arunachal Pradesh. Valid Photo ID (such as Aadhaar Card) and 2 passport-sized photographs required (10 official working days processing).',
        'For Foreigners: Protected Area Permit (PAP) is required to enter Arunachal Pradesh.',
        'For Bumla Pass Permit: Special permit from the Indian Army required. Address ID proof + 2 passport photos. Only permitted local registered SUVs allowed (max 6 persons per SUV).',
        'Permit approval and border zone access remain subject to prevailing military and government guidelines.',
      ]),
      cancellationPolicy: JSON.stringify({
        terms: [
          'a) 50% refund before 75 days from the start of the program.',
          'b) 25% refund before 45 days from the start of the program.',
          'c) No refund before 30 days from the start of the program.',
          'd) If you are unable to attend the program there will be no refunds and no re-registration for this.',
          'e) In case if you leave the program for any reason there will be no refund. This will be considered as a cancellation of your registration.',
          'f) For online payments, a refund will be made by the same mode of payment, i.e, via Google pay (QR Code) / NEFT / IMPS / bank account. The money will be credited to the respective bank account. Please allow us up to 4 weeks to process the refund.',
          'g) There will not be any refund for a no-show.',
        ],
      }),
      paymentTerms: JSON.stringify({
        bankDetails: {
          accountNo: '201037169009',
          accountName: 'Shlloka Yatra Private Limited',
          ifsc: 'INDB0000672',
          accountType: 'Current account',
          bank: 'IndusInd Bank',
        },
        notice: 'Please ensure all payment is done and confirmation received. Travel plans for the retreat are to be finalized after confirmation of your participation in the program.',
        helpline: '+91 6366852888 / Volunteers@shlloka.com',
      }),
      heroImage: '/assets/shlloka-yatra/images/sy_img_005.jpg',
      status: 'AVAILABLE',
      isFeatured: true,
    },
  });

  // Link Kailash routes to Kailash package
  await prisma.route.updateMany({
    where: { routeNumber: { in: [1, 2, 3] } },
    data: { packageId: kailashPackage.id },
  });

  // Link Kailash departures (batches 1..8) to Kailash package
  await prisma.departure.updateMany({
    where: { batchNumber: { lte: 8 } },
    data: { packageId: kailashPackage.id },
  });

  // Link any existing bookings without packageId to Kailash package
  await prisma.booking.updateMany({
    where: { packageId: null },
    data: { packageId: kailashPackage.id },
  });

  // 4. Create Route & Departure for Dwaraka & Somnath
  let dwarakaRoute = await prisma.route.findUnique({ where: { code: 'dwaraka-somnath' } });
  if (!dwarakaRoute) {
    dwarakaRoute = await prisma.route.create({
      data: {
        routeNumber: 4,
        name: 'Dwaraka & Somnath Yatra',
        code: 'dwaraka-somnath',
        approachType: 'LAND_LUXURY_COACH',
        titleTag: 'Dwarkadhish & Somnath Jyotirlinga Spiritual Retreat',
        durationDays: 6,
        description: '5 Nights / 6 Days sacred retreat covering Dwarkadhish Temple, Bet Dwarka, Somnath Jyotirlinga, and Jamnagar.',
        startingFromInr: 66000,
        image: '/assets/shlloka-yatra/images/sy_img_001.jpg',
        packageId: dwarakaPackage.id,
        highlights: JSON.stringify([
          'Evening aarti at Dwarkadhish Temple and Gomti Ghat walk',
          'Nageshwar Jyotirlinga, Gopi Talav & Bet Dwarka via Sudarshan Setu bridge',
          'Somnath Jyotirlinga darshan and Sound & Light Show by the sea',
          'Triveni Sangam, Bhalka Tirth, and Gita Mandir',
          'Lakhota Lake & non-stop Ram Dhun chanting at Bala Hanuman Temple in Jamnagar',
        ]),
        itinerary: JSON.stringify([
          { day: 1, title: 'Day 1: Jamnagar Airport to Dwarka & Evening Aarti', desc: 'Pick-up from Jamnagar Airport and drive to Dwarka (about 2½ hrs). Check in and freshen up. Evening aarti at Dwarkadhish Temple and a walk along Gomti Ghat.' },
          { day: 2, title: 'Day 2: Nageshwar Jyotirlinga, Bet Dwarka & Shivrajpur Beach', desc: 'Breakfast. Visit Nageshwar Jyotirlinga, Gopi Talav and Bet Dwarka across the Sudarshan Setu bridge, then Rukmini Devi Temple. Sunset at Shivrajpur Blue Flag beach.' },
          { day: 3, title: 'Day 3: Coastal Drive to Somnath via Porbandar', desc: 'Breakfast and check out. Coastal drive to Somnath with a stop at Kirti Mandir, Porbandar – Gandhiji’s birthplace (about 5 hrs in all). Evening aarti at Somnath Jyotirlinga and the Sound & Light Show by the sea.' },
          { day: 4, title: 'Day 4: Bhalka Tirth, Triveni Sangam & Somnath Promenade', desc: 'After breakfast visit Bhalka Tirth, Triveni Sangam, Gita Mandir and the Panch Pandav caves. Afternoon at leisure; evening walk on the Somnath promenade.' },
          { day: 5, title: 'Day 5: Somnath to Jamnagar & Bala Hanuman Temple', desc: 'Breakfast and check out. Comfortable drive to Jamnagar (about 5 hrs, with a lunch break). Check in, then evening at Lakhota Lake and Bala Hanuman Temple, known for its non-stop Ram Dhun chanting.' },
          { day: 6, title: 'Day 6: Jamnagar Bandhani Shopping & Airport Drop', desc: 'Breakfast and check out. Free time for shopping for Jamnagar bandhani, then drop at Jamnagar Airport.' },
        ]),
        pricingTiers: {
          create: [
            {
              passportType: 'INDIAN',
              basePrice: 66000,
              currency: 'INR',
              gstPercentage: 0,
              depositRequired: 25000,
              termsNotes: 'Double sharing accommodation. GST treatment pending client confirmation.',
            },
            {
              passportType: 'FOREIGN',
              basePrice: 66000,
              currency: 'INR',
              gstPercentage: 0,
              depositRequired: 25000,
              termsNotes: 'Double sharing accommodation. Currency conversion and tax pending client confirmation.',
            },
          ],
        },
      },
    });
  }

  let dwarakaDeparture = await prisma.departure.findUnique({ where: { slug: 'dwaraka-somnath-jan-2027' } });
  if (!dwarakaDeparture) {
    dwarakaDeparture = await prisma.departure.create({
      data: {
        batchNumber: 9,
        name: 'Dwaraka & Somnath — Jan 2027',
        slug: 'dwaraka-somnath-jan-2027',
        arrivalDate: new Date('2027-01-10T00:00:00Z'),
        departureDate: new Date('2027-01-15T00:00:00Z'),
        totalDays: 6,
        isFullMoon: false,
        totalCapacity: 20,
        bookedSeats: 0,
        status: 'AVAILABLE',
        description: 'Official 5 Nights / 6 Days sacred retreat from 10 January to 15 January 2027.',
        notes: 'Covers Dwarka (Pride Elite), Somnath (Lords Inn), and Jamnagar (Lemon Tree).',
        packageId: dwarakaPackage.id,
      },
    });
  }

  // 5. Create Route & Departure for Kamakhya & Arunachal
  let kamakhyaRoute = await prisma.route.findUnique({ where: { code: 'kamakhya-arunachal' } });
  if (!kamakhyaRoute) {
    kamakhyaRoute = await prisma.route.create({
      data: {
        routeNumber: 5,
        name: 'Kamakhya & Arunachal',
        code: 'kamakhya-arunachal',
        approachType: 'MOUNTAIN_SUV_ESCORT',
        titleTag: 'Sacred Shaktipeeth, Chug Valley & Tawang Monasteries',
        durationDays: 9,
        description: '9-day expedition covering Kamakhya Temple, Tezpur, Dirang, Chug Valley, Tawang Monastery, and Bumla Pass.',
        startingFromInr: 86000,
        image: '/assets/shlloka-yatra/images/sy_img_005.jpg',
        packageId: kamakhyaPackage.id,
        highlights: JSON.stringify([
          'Kamakhya Temple darshan atop Nilachal Hill in Guwahati',
          'Dolphin Point on Brahmaputra & Maha Mrityunjay Mandir in Tezpur',
          'Orchid Research Centre in Tipi & scenic tea gardens of Assam',
          'Authentic Monpa village farm-to-table culinary experience in Chug Valley',
          'Bumla Pass on Indo-China border with Indian Army escort, PT Tso & Madhuri Lake',
          'Tawang Monastery, Buddha Statue, War Memorial & Sixth Dalai Lama Gompa',
          'Sela Pass & Sela Lake high-altitude crossing',
        ]),
        itinerary: JSON.stringify([
          { day: 1, title: 'Day 1: Arrival in Guwahati & Kamakhya Darshan', desc: 'Arrival at Guwahati Airport, check in and post lunch visit to the renowned Kamakhya Temple (Optional), perched atop Nilachal Hill. Evening at leisure. Overnight Guwahati.' },
          { day: 2, title: 'Day 2: Guwahati to Tezpur (190 km)', desc: 'Scenic journey to Tezpur. Dolphin Point in the Brahmaputra river, Maha Mrityunjay Mandir. Evening at leisure. Night Stay at Tezpur.' },
          { day: 3, title: 'Day 3: Tezpur to Dirang (195 km)', desc: 'Lush green tea estates, Orchid Research Centre at Tipi, waterfalls, Nag Mandir. Night Stay at Dirang.' },
          { day: 4, title: 'Day 4: Dirang to Chug Valley & Tawang (150 km)', desc: 'Visit beautiful Chug Valley, farm-to-table meal, authentic local culinary experience, scenic mountain drive to Tawang.' },
          { day: 5, title: 'Day 5: Tawang to Bumla Pass (70 km round-trip)', desc: 'Bumla Pass on the Indo-China border with Indian Army permit. Escorted to Tibetan border. PT Tso Lake and Madhuri Lake. Private local SUV included.' },
          { day: 6, title: 'Day 6: Tawang Sightseeing (70 km)', desc: 'Tawang Monastery, Buddha Statue, War Memorial, Sixth Dalai Lama Gompa. Night stay at Tawang.' },
          { day: 7, title: 'Day 7: Tawang to Dirang / Bhalukpong (157 km)', desc: 'Drive across Sela Pass and Sela Lake. Jang Waterfall, Nyukmadung War Memorial, Dirang Hot Spring, Sangti Valley if time permits. Note: Brochure states overnight at Bhalukpong.' },
          { day: 8, title: 'Day 8: Dirang to Tezpur (190 km)', desc: 'Upper and Lower Gompa near Bomdila. Drive to Tezpur with relaxing evening.' },
          { day: 9, title: 'Day 9: Tezpur to Guwahati Departure (190 km)', desc: 'Drive from Tezpur to Guwahati Airport, departure for onward journey.' },
        ]),
        pricingTiers: {
          create: [
            {
              passportType: 'INDIAN',
              basePrice: 86000,
              currency: 'INR',
              gstPercentage: 0,
              depositRequired: 25000,
              termsNotes: 'Twin occupancy: ₹86,000 per person. Single occupancy: ₹1,40,000. GST pending client confirmation.',
            },
            {
              passportType: 'FOREIGN',
              basePrice: 86000,
              currency: 'INR',
              gstPercentage: 0,
              depositRequired: 25000,
              termsNotes: 'Twin occupancy: ₹86,000 per person. Single occupancy: ₹1,40,000. PAP instructions apply.',
            },
          ],
        },
      },
    });
  }

  let kamakhyaDeparture = await prisma.departure.findUnique({ where: { slug: 'kamakhya-arunachal-feb-2027' } });
  if (!kamakhyaDeparture) {
    kamakhyaDeparture = await prisma.departure.create({
      data: {
        batchNumber: 10,
        name: 'Kamakhya & Arunachal — Feb 2027',
        slug: 'kamakhya-arunachal-feb-2027',
        arrivalDate: new Date('2027-02-20T00:00:00Z'),
        departureDate: new Date('2027-02-28T00:00:00Z'),
        totalDays: 9,
        isFullMoon: false,
        totalCapacity: 18,
        bookedSeats: 0,
        status: 'AVAILABLE',
        description: 'Official 9-day pilgrimage from 20 February to 28 February 2027.',
        notes: 'Covers Guwahati, Tezpur, Dirang, Chug Valley, Tawang and Bumla Pass.',
        packageId: kamakhyaPackage.id,
      },
    });
  }

  console.log('Successfully seeded all 3 packages, routes, and departures!');
}

seedPackages()
  .catch((err) => {
    console.error('Package seeding error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
