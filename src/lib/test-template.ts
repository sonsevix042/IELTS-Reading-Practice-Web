export const IELTS_READING_JSON_TEMPLATE = {
  slug: "sample-urban-rooftop-biodiversity",
  title: "Sample Template: Urban Rooftop Biodiversity and Pollinator Corridors",
  source: "IELTS Reading JSON Template",
  topic: "Urban Ecology",
  mode: "SINGLE_PASSAGE",
  durationSeconds: 1200,
  description:
    "Tệp JSON mẫu chuẩn quy cách cho đề Single Passage (13 câu hỏi, 20 phút). Bạn có thể tải xuống, chỉnh sửa hoặc nạp trực tiếp vào Kho đề.",
  passages: [
    {
      passageNumber: 1,
      title: "Skyline Meadows: How Green Roofs Support Urban Pollinators",
      subtitle: "Ecological evidence from temperate cities on rooftop biodiversity",
      paragraphs: [
        {
          label: "A",
          content:
            "Across densely built metropolitan centres, asphalt streets and glass towers fragment natural habitats into isolated pockets too small for many wild bees and butterflies to cross. Over the past two decades, municipal planners in Basel, Toronto, and Singapore have encouraged the installation of vegetated rooftops—commonly known as green roofs—originally to insulate buildings and slow rainwater runoff. Biologists surveying these elevated gardens soon noticed an unexpected secondary benefit: even high above street traffic, flowering roof plots attract diverse communities of solitary bees, hoverflies, and beetles.",
        },
        {
          label: "B",
          content:
            "Not all green roofs offer equal ecological value, however. Early commercial installations typically relied on shallow mats of drought-tolerant sedum succulents planted in uniform substrates less than eight centimetres deep. While sedum mats survive summer heat with minimal irrigation, field comparisons in London revealed that monoculture sedum roofs support far fewer pollinator species than 'biodiverse' roofs built with varied substrate depths, weathered timber, sandy mounds, and native wildflowers that bloom across spring and autumn.",
        },
        {
          label: "C",
          content:
            "Height above street level also shapes which insects successfully colonize rooftop habitats. Trap monitoring on commercial buildings in Chicago indicated that wild bee abundance remained relatively steady up to six storeys, yet declined noticeably above twelve storeys where stronger wind gusts force small flying insects to expend extra energy. Researchers nevertheless recorded ground-nesting solitary bees establishing burrows inside deeper rooftop soil pockets when nearby street-level parks acted as stepping stones.",
        },
        {
          label: "D",
          content:
            "Crucially, isolated rooftop gardens function best when linked into wider urban green corridors rather than treated as standalone ornaments. Entomologists studying Zurich's municipal rooftop network found that pollen diversity carried by rooftop bees rose significantly whenever native street trees and balcony planters filled the gaps between buildings. Thoughtful plant selection—avoiding pesticide-treated ornamental blooms and prioritizing nectar-rich native flora—turns barren urban skylines into resilient ecological bridges.",
        },
      ],
      questionGroups: [
        {
          questionType: "TFNG",
          startQuestion: 1,
          endQuestion: 4,
          instruction:
            "Questions 1–4: Do the following statements agree with the information given in the passage? Choose TRUE, FALSE, or NOT GIVEN.",
          questions: [
            {
              questionNumber: 1,
              prompt:
                "Green roofs in Basel and Singapore were originally promoted mainly to create bee sanctuaries.",
              acceptedAnswers: ["FALSE"],
              explanation:
                "Đoạn A cho biết mái xanh ban đầu được khuyến khích để cách nhiệt cho tòa nhà và làm chậm dòng chảy nước mưa, còn lợi ích thu hút thụ phấn chỉ được phát hiện ngoài dự kiến sau đó.",
              evidenceQuote:
                "Over the past two decades, municipal planners in Basel, Toronto, and Singapore have encouraged the installation of vegetated rooftops—commonly known as green roofs—originally to insulate buildings and slow rainwater runoff.",
              evidenceParagraphLabel: "A",
            },
            {
              questionNumber: 2,
              prompt:
                "Shallow roofs planted solely with sedum require frequent artificial watering during summer.",
              acceptedAnswers: ["FALSE"],
              explanation:
                "Đoạn B nêu rõ thảm cây sedum chịu hạn sống sót qua nắng nóng mùa hè với lượng tưới tối thiểu (minimal irrigation).",
              evidenceQuote:
                "While sedum mats survive summer heat with minimal irrigation, field comparisons in London revealed that monoculture sedum roofs support far fewer pollinator species than 'biodiverse' roofs built with varied substrate depths, weathered timber, sandy mounds, and native wildflowers that bloom across spring and autumn.",
              evidenceParagraphLabel: "B",
            },
            {
              questionNumber: 3,
              prompt:
                "Building height had no measurable impact on wild bee numbers in Chicago surveys.",
              acceptedAnswers: ["FALSE"],
              explanation:
                "Đoạn C ghi nhận số lượng ong hoang dã giữ ổn định đến tầng 6 nhưng giảm rõ rệt trên 12 tầng do gió mạnh hơn.",
              evidenceQuote:
                "Trap monitoring on commercial buildings in Chicago indicated that wild bee abundance remained relatively steady up to six storeys, yet declined noticeably above twelve storeys where stronger wind gusts force small flying insects to expend extra energy.",
              evidenceParagraphLabel: "C",
            },
            {
              questionNumber: 4,
              prompt:
                "Zurich now spends more public funding on rooftop gardens than on ground-level city parks.",
              acceptedAnswers: ["NOT GIVEN"],
              explanation:
                "Đoạn D chỉ nhắc nghiên cứu mạng lưới mái xanh tại Zurich, không hề so sánh ngân sách công giữa vườn mái và công viên mặt đất.",
              evidenceQuote:
                "Entomologists studying Zurich's municipal rooftop network found that pollen diversity carried by rooftop bees rose significantly whenever native street trees and balcony planters filled the gaps between buildings.",
              evidenceParagraphLabel: "D",
            },
          ],
        },
        {
          questionType: "MCQ_SINGLE",
          startQuestion: 5,
          endQuestion: 8,
          instruction: "Questions 5–8: Choose the correct letter, A, B, C, or D.",
          questions: [
            {
              questionNumber: 5,
              prompt:
                "What did London field comparisons show about 'biodiverse' roofs compared with monoculture sedum roofs?",
              options: [
                {
                  key: "A",
                  text: "They cost less to install on older commercial rooftops.",
                },
                {
                  key: "B",
                  text: "They sustain a noticeably wider variety of pollinating insects.",
                },
                {
                  key: "C",
                  text: "They eliminate the need for native wildflowers across spring.",
                },
                {
                  key: "D",
                  text: "They require uniform soil depths under eight centimetres.",
                },
              ],
              acceptedAnswers: ["B"],
              explanation:
                "Đoạn B đối chiếu mái sedum đơn canh nuôi được ít loài thụ phấn hơn nhiều so với mái đa dạng sinh học.",
              evidenceQuote:
                "While sedum mats survive summer heat with minimal irrigation, field comparisons in London revealed that monoculture sedum roofs support far fewer pollinator species than 'biodiverse' roofs built with varied substrate depths, weathered timber, sandy mounds, and native wildflowers that bloom across spring and autumn.",
              evidenceParagraphLabel: "B",
            },
            {
              questionNumber: 6,
              prompt:
                "Why did wild bee numbers drop on roofs higher than twelve storeys in Chicago?",
              options: [
                {
                  key: "A",
                  text: "Higher rooftops lacked sunlight needed by wildflowers.",
                },
                {
                  key: "B",
                  text: "Stronger air currents increased the flight effort required by small insects.",
                },
                {
                  key: "C",
                  text: "Commercial tenants banned solitary bees from office terraces.",
                },
                {
                  key: "D",
                  text: "Rooftop soil pockets were removed above the sixth storey.",
                },
              ],
              acceptedAnswers: ["B"],
              explanation:
                "Đoạn C giải thích gió giật mạnh hơn ở độ cao trên 12 tầng buộc côn trùng bay nhỏ phải tiêu tốn nhiều năng lượng hơn.",
              evidenceQuote:
                "Trap monitoring on commercial buildings in Chicago indicated that wild bee abundance remained relatively steady up to six storeys, yet declined noticeably above twelve storeys where stronger wind gusts force small flying insects to expend extra energy.",
              evidenceParagraphLabel: "C",
            },
            {
              questionNumber: 7,
              prompt:
                "What helped ground-nesting solitary bees reach deeper soil pockets on rooftops?",
              options: [
                {
                  key: "A",
                  text: "Nearby ground-level parks serving as intermediate stepping stones.",
                },
                {
                  key: "B",
                  text: "Glass towers reflecting heat toward upper-storey gardens.",
                },
                {
                  key: "C",
                  text: "Automated irrigation pipes installed beneath asphalt roads.",
                },
                {
                  key: "D",
                  text: "Pesticide sprays applied around ornamental street trees.",
                },
              ],
              acceptedAnswers: ["A"],
              explanation:
                "Đoạn C cho biết ong đơn độc làm tổ trong đất vẫn lập ổ được trên mái khi có các công viên mặt đất gần đó đóng vai trò trạm trung chuyển (stepping stones).",
              evidenceQuote:
                "Researchers nevertheless recorded ground-nesting solitary bees establishing burrows inside deeper rooftop soil pockets when nearby street-level parks acted as stepping stones.",
              evidenceParagraphLabel: "C",
            },
            {
              questionNumber: 8,
              prompt:
                "According to Paragraph D, how can cities maximize the ecological benefit of green roofs?",
              options: [
                {
                  key: "A",
                  text: "Keep each rooftop isolated from surrounding street vegetation.",
                },
                {
                  key: "B",
                  text: "Plant pesticide-treated exotic flowers on high towers.",
                },
                {
                  key: "C",
                  text: "Connect rooftop plots with street trees and balcony plants.",
                },
                {
                  key: "D",
                  text: "Restrict green roofs to residential neighbourhoods only.",
                },
              ],
              acceptedAnswers: ["C"],
              explanation:
                "Đoạn D nhấn mạnh cây xanh đường phố và chậu ban công nối khoảng cách giữa các tòa nhà giúp tăng đa dạng phấn hoa và tạo hành lang xanh.",
              evidenceQuote:
                "Entomologists studying Zurich's municipal rooftop network found that pollen diversity carried by rooftop bees rose significantly whenever native street trees and balcony planters filled the gaps between buildings.",
              evidenceParagraphLabel: "D",
            },
          ],
        },
        {
          questionType: "SUMMARY_COMPLETION",
          startQuestion: 9,
          endQuestion: 11,
          instruction:
            "Questions 9–11: Complete the summary below. Choose NO MORE THAN TWO WORDS from the passage for each answer.",
          wordLimit: 2,
          wordLimitLabel: "NO MORE THAN TWO WORDS",
          groupBody: {
            "kind": "paragraphs",
            "title": "Designing Pollinator-Friendly Rooftops",
            "blocks": [
              "While standard rooftops covered in {{q9}} plants handle dry summer weather well, richer habitats mix deeper soil, sandy mounds, and {{q10}} to nourish wild insects across multiple seasons. Linking rooftops with street-level trees helps turn city roofs into {{q11}} that support pollinator movement."
            ],
          },
          questions: [
            {
              questionNumber: 9,
              prompt: "Summary gap 9: drought-tolerant succulent type",
              acceptedAnswers: ["sedum"],
              explanation:
                "Đoạn B đề cập các lắp đặt thương mại sớm dùng thảm cây mọng nước chịu hạn là sedum.",
              evidenceQuote:
                "Early commercial installations typically relied on shallow mats of drought-tolerant sedum succulents planted in uniform substrates less than eight centimetres deep.",
              evidenceParagraphLabel: "B",
            },
            {
              questionNumber: 10,
              prompt: "Summary gap 10: flowering plants blooming across seasons",
              acceptedAnswers: ["native wildflowers", "wildflowers"],
              explanation:
                "Đoạn B nêu mái đa dạng sinh học trồng hoa dại bản địa (native wildflowers) nở xuyên mùa xuân và thu.",
              evidenceQuote:
                "While sedum mats survive summer heat with minimal irrigation, field comparisons in London revealed that monoculture sedum roofs support far fewer pollinator species than 'biodiverse' roofs built with varied substrate depths, weathered timber, sandy mounds, and native wildflowers that bloom across spring and autumn.",
              evidenceParagraphLabel: "B",
            },
            {
              questionNumber: 11,
              prompt: "Summary gap 11: ecological role of connected urban rooftops",
              acceptedAnswers: ["ecological bridges", "green corridors"],
              explanation:
                "Đoạn D kết luận lựa chọn cây hợp lý biến đường chân trời đô thị thành cầu nối sinh thái bền vững (ecological bridges).",
              evidenceQuote:
                "Thoughtful plant selection—avoiding pesticide-treated ornamental blooms and prioritizing nectar-rich native flora—turns barren urban skylines into resilient ecological bridges.",
              evidenceParagraphLabel: "D",
            },
          ],
        },
        {
          questionType: "SHORT_ANSWER",
          startQuestion: 12,
          endQuestion: 13,
          instruction:
            "Questions 12–13: Answer the questions below. Choose NO MORE THAN TWO WORDS from the passage for each answer.",
          wordLimit: 2,
          wordLimitLabel: "NO MORE THAN TWO WORDS",
          questions: [
            {
              questionNumber: 12,
              prompt:
                "Besides solitary bees and hoverflies, which insect group was observed visiting rooftop flowers?",
              acceptedAnswers: ["beetles"],
              explanation:
                "Đoạn A liệt kê ong đơn độc, ruồi giả ong và bọ cánh cứng (beetles) bị thu hút bởi các vườn hoa trên mái.",
              evidenceQuote:
                "Biologists surveying these elevated gardens soon noticed an unexpected secondary benefit: even high above street traffic, flowering roof plots attract diverse communities of solitary bees, hoverflies, and beetles.",
              evidenceParagraphLabel: "A",
            },
            {
              questionNumber: 13,
              prompt:
                "What should urban designers avoid planting on green roofs because of chemical treatments?",
              acceptedAnswers: ["ornamental blooms"],
              explanation:
                "Đoạn D khuyên tránh các loài hoa cảnh đã xử lý thuốc trừ sâu (pesticide-treated ornamental blooms -> tối đa 2 từ: ornamental blooms).",
              evidenceQuote:
                "Thoughtful plant selection—avoiding pesticide-treated ornamental blooms and prioritizing nectar-rich native flora—turns barren urban skylines into resilient ecological bridges.",
              evidenceParagraphLabel: "D",
            },
          ],
        },
      ],
    },
  ],
} as const;
