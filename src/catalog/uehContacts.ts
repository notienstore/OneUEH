export type ContactGroupId =
  | "academic"
  | "student"
  | "infra"
  | "colleges";

export interface ContactSubItem {
  role: string;
  person?: string;
  email?: string;
  phone?: string;
  note?: string;
}

export interface DepartmentContact {
  id: string;
  groupId: ContactGroupId;
  name: string;
  shortName?: string;
  purpose: string;
  leader?: string;
  email?: string;
  phone?: string;
  address?: string;
  website?: string;
  subItems?: ContactSubItem[];
  keywords?: string[];
}

export interface ContactGroupMeta {
  id: ContactGroupId;
  num: string;
  label: string;
  shortLabel: string;
}

export const UEH_MAIN_SWITCHBOARD = {
  phone: "(028) 7306 1976",
  email: "info@ueh.edu.vn",
  supportUrl: "https://hotro.ueh.edu.vn",
};

export const CONTACT_GROUPS: ContactGroupMeta[] = [
  { id: "academic", num: "01", label: "Học tập, Đào tạo & Khảo thí", shortLabel: "Học tập & Thi" },
  { id: "student", num: "02", label: "Chăm sóc SV, Đời sống & Tài chính", shortLabel: "SV & Tài chính" },
  { id: "infra", num: "03", label: "Hạ tầng số, Thư viện & Kết nối", shortLabel: "Hạ tầng & TV" },
  { id: "colleges", num: "04", label: "Trường thành viên & UEH Mekong", shortLabel: "Trường & Mekong" },
];

/**
 * Thông tin liên hệ chính thức tổng hợp từ các trang công khai trên ueh.edu.vn / isb.edu.vn (12/2026).
 * Chỉ lưu kênh liên hệ và lãnh đạo/chuyên viên đã công bố chính thức; không lưu thông tin cá nhân riêng tư.
 */
export const UEH_CONTACTS: DepartmentContact[] = [
  // 01. Học tập, Đào tạo & Khảo thí
  {
    id: "ban-dao-tao",
    groupId: "academic",
    name: "Ban Đào tạo",
    purpose: "ĐKHP, thời khóa biểu, bảng điểm, xét tốt nghiệp và học vụ.",
    leader: "PGS.TS. Đinh Thị Thu Hồng (Trưởng ban)",
    email: "daotao1@ueh.edu.vn",
    phone: "(028) 7306 1976 · ext 4022",
    address: "P. A0.14 / A0.01, 59C Nguyễn Đình Chiểu, Q.3",
    website: "https://daotao.ueh.edu.vn",
    keywords: ["dkhp", "chinh quy", "tot nghiep", "bang diem", "hoc vu", "thoi khoa bieu"],
    subItems: [
      { role: "Email chung Ban Đào tạo", email: "daotao@ueh.edu.vn", phone: "(028) 7306 1976" },
      { role: "Đại học Chính quy", email: "daotao1@ueh.edu.vn", phone: "ext 4022" },
      { role: "Sau đại học (ThS / TS)", email: "sdh@ueh.edu.vn", phone: "ext 3001", note: "Tuyển sinh TS: ext 3008, 3010" },
      { role: "Vừa làm vừa học & ngắn hạn", email: "vlvh@ueh.edu.vn", phone: "ext 5001" },
      { role: "Hồ sơ / học vụ", person: "Phạm Trung Tấn", phone: "ext 4004" },
      { role: "Xét chuẩn đầu ra ngoại ngữ", person: "Nguyễn Thị Kim Uyên", phone: "ext 4005" },
      { role: "Miễn giảm học phí", person: "Ngô Thị Lan", phone: "ext 4006" },
      { role: "Xét tuyển", person: "Võ Thành Trung", phone: "ext 4009" },
      { role: "Miễn học phần tiếng Anh", person: "Vũ Thiên Trinh", phone: "ext 4010" },
    ],
  },
  {
    id: "ban-khao-thi",
    groupId: "academic",
    name: "Ban Khảo thí – Đánh giá năng lực",
    purpose: "Lịch thi, phúc khảo và chứng chỉ ngoại ngữ / tin học.",
    leader: "TS. Nguyễn Quốc Khanh (PTB phụ trách) · ThS. Nguyễn Thị Kim Chi (PTB)",
    email: "khaothi@ueh.edu.vn",
    phone: "(028) 7306 1976 · ext 6001",
    address: "P. B2-601, 279 Nguyễn Tri Phương, Q.10",
    website: "https://khaothi.ueh.edu.vn",
    keywords: ["thi", "phuc khao", "vstep", "mos", "chung chi", "ngoai ngu"],
    subItems: [
      { role: "Khảo thí – ĐGNL chung", email: "khaothi@ueh.edu.vn", phone: "ext 6001" },
      { role: "Tổ chức thi chứng chỉ", email: "ttkt@ueh.edu.vn", phone: "ext 6001" },
    ],
  },
  {
    id: "qaic",
    groupId: "academic",
    name: "Ban Bảo đảm chất lượng & Kiểm soát nội bộ (QAIC)",
    purpose: "Khảo sát người học, kiểm định và chất lượng đào tạo.",
    email: "qaic@ueh.edu.vn",
    phone: "(028) 7306 1976 · ext 7030",
    address: "P. A.217, 59C Nguyễn Đình Chiểu, Q.3",
    website: "https://qaic.ueh.edu.vn",
    keywords: ["khao sat", "kiem dinh", "qaic", "chat luong"],
    subItems: [
      { role: "Hỗ trợ người học về chất lượng", email: "qaqd.support@ueh.edu.vn", phone: "ext 7030" },
    ],
  },

  // 02. Chăm sóc SV, Đời sống & Tài chính
  {
    id: "dsa",
    groupId: "student",
    name: "Ban Chăm sóc người học (DSA)",
    purpose: "Hỗ trợ sinh viên, học bổng, điểm rèn luyện, BHYT và KTX.",
    leader: "ThS. Nguyễn Văn Đương (PTB phụ trách)",
    email: "dsa@ueh.edu.vn",
    phone: "(028) 7306 1976 · ext 1001",
    address: "P. A.002 · B1.111 · N1.201 (Cơ sở A, B, N)",
    website: "https://dsa.ueh.edu.vn",
    keywords: ["hoc bong", "bhyt", "ky tuc xa", "ktx", "y te", "tam ly", "drs"],
    subItems: [
      { role: "Tiếp nhận & giải đáp chung", email: "dsa@ueh.edu.vn", phone: "ext 1001, 1003" },
      { role: "Học bổng & tín dụng học tập", person: "Nguyễn Minh Lộc", phone: "ext 1004" },
      { role: "Bộ phận Y tế & BHYT", email: "yte@ueh.edu.vn", phone: "ext 1023, 1024, 1026" },
      { role: "KTX 135 Trần Hưng Đạo (Q.1)", email: "ktx@ueh.edu.vn", phone: "ext 1030" },
      { role: "KTX 43-45 Nguyễn Chí Thanh (Q.5)", email: "ktx@ueh.edu.vn", phone: "ext 1031" },
    ],
  },
  {
    id: "ban-tai-chinh",
    groupId: "student",
    name: "Ban Tài chính – Kế hoạch đầu tư",
    purpose: "Học phí, biên lai, hoàn trả và các vấn đề tài chính học tập.",
    leader: "ThS. Trần Hoàng Tâm (Trưởng ban)",
    email: "dfi-student@ueh.edu.vn",
    phone: "(028) 7306 1976 · ext 9001",
    address: "P. A.009, 59C Nguyễn Đình Chiểu, Q.3",
    website: "https://tckt.ueh.edu.vn",
    keywords: ["hoc phi", "bien lai", "thanh toan", "tai chinh", "ke toan"],
    subItems: [
      { role: "Hỗ trợ người học (học phí)", email: "dfi-student@ueh.edu.vn", phone: "ext 9001" },
      { role: "Liên hệ viên chức / đơn vị", email: "dfi-contact@ueh.edu.vn", phone: "ext 9001" },
    ],
  },
  {
    id: "youth",
    groupId: "student",
    name: "Đoàn Thanh niên – Hội Sinh viên UEH",
    purpose: "Phong trào sinh viên, CLB, tình nguyện và Sinh viên 5 tốt.",
    email: "youth@ueh.edu.vn",
    phone: "(028) 7306 1976 · ext 2040",
    address: "P. B1.1106, 279 Nguyễn Tri Phương, Q.10",
    website: "https://youth.ueh.edu.vn",
    keywords: ["doan", "hoi", "youth", "clb", "sv5t", "tinh nguyen"],
  },

  // 03. Hạ tầng số, Thư viện & Kết nối
  {
    id: "qtht-cntt",
    groupId: "infra",
    name: "Ban Quản trị hạ tầng (CNTT)",
    purpose: "Email sinh viên, Wi-Fi, LMS, thẻ sinh viên và sự cố kỹ thuật.",
    email: "qtht@ueh.edu.vn",
    address: "P. A.205 / B2.603",
    website: "https://cntt.ueh.edu.vn",
    keywords: ["cntt", "it", "email", "wifi", "lms", "mat khau", "tai khoan"],
    subItems: [
      { role: "Cổng gửi yêu cầu hỗ trợ CNTT", email: "qtht@ueh.edu.vn", note: "hotro.ueh.edu.vn" },
    ],
  },
  {
    id: "smartlib",
    groupId: "infra",
    name: "Thư viện thông minh (UEH Smart Library)",
    purpose: "Tài liệu số, mượn trả sách và phòng học nhóm thư viện.",
    leader: "ThS. Hoàng Tuyết Anh (Giám đốc Thư viện)",
    email: "askusnow@ueh.edu.vn",
    phone: "(028) 7306 1976 · ext 1050",
    address: "Tòa B1 Lầu 6, 279 Nguyễn Tri Phương, Q.10",
    website: "https://smartlib.ueh.edu.vn",
    keywords: ["thu vien", "sach", "library", "tai lieu"],
  },
  {
    id: "dcp-truyenthong",
    groupId: "infra",
    name: "Ban Truyền thông & Phát triển đối tác",
    purpose: "Truyền thông, sự kiện, nhận diện thương hiệu và tuyển sinh.",
    email: "dcp@ueh.edu.vn",
    phone: "(028) 3823 5778",
    address: "P. A2.09, 59C Nguyễn Đình Chiểu, Q.3",
    website: "https://ueh.edu.vn",
    keywords: ["truyen thong", "tuyen sinh", "su kien", "doi tac"],
    subItems: [
      { role: "Hòm thư truyền thông khác", email: "comm@ueh.edu.vn", phone: "(028) 3823 5778" },
    ],
  },
  {
    id: "rmic",
    groupId: "infra",
    name: "Ban Nghiên cứu – Phát triển & Gắn kết toàn cầu (RMIC)",
    purpose: "Nghiên cứu khoa học, tạp chí và hợp tác quốc tế.",
    email: "rmic@ueh.edu.vn",
    phone: "(028) 3829 5603 · (028) 3827 4991",
    address: "P. A1.12, 59C Nguyễn Đình Chiểu, Q.3",
    keywords: ["nckh", "quoc te", "rmic", "nghien cuu"],
  },
  {
    id: "alumni",
    groupId: "infra",
    name: "Mạng lưới Cựu sinh viên (UEH Alumni)",
    purpose: "Kết nối cựu sinh viên, cố vấn nghề nghiệp và cộng đồng.",
    email: "alumni@ueh.edu.vn",
    phone: "(028) 3822 9646",
    address: "59C Nguyễn Đình Chiểu, Q.3",
    website: "https://alumni.ueh.edu.vn",
    keywords: ["cuu sinh vien", "alumni", "nghe nghiep"],
  },

  // 04. Trường thành viên & UEH Mekong
  {
    id: "cob",
    groupId: "colleges",
    name: "Trường Kinh doanh UEH (COB)",
    purpose: "Quản trị, Kinh doanh quốc tế, Marketing, Tài chính, Kế toán.",
    email: "cob@ueh.edu.vn",
    phone: "(028) 3829 5299 · ext 8001",
    website: "https://cob.ueh.edu.vn",
    keywords: ["cob", "kinh doanh", "marketing", "ke toan", "tai chinh"],
  },
  {
    id: "celg",
    groupId: "colleges",
    name: "Trường Kinh tế, Luật & Quản lý nhà nước (CELG)",
    purpose: "Kinh tế học, Luật kinh tế, Quản lý công và Bất động sản.",
    email: "celg@ueh.edu.vn",
    phone: "(028) 3526 5828 · ext 8002",
    website: "https://celg.ueh.edu.vn",
    keywords: ["celg", "kinh te", "luat", "quan ly nha nuoc"],
  },
  {
    id: "ctd",
    groupId: "colleges",
    name: "Trường Công nghệ & Thiết kế (CTD)",
    purpose: "CNTT kinh doanh, Thiết kế, Robot/AI và Truyền thông số.",
    email: "ctd@ueh.edu.vn",
    phone: "(028) 3853 0830 · ext 8003",
    website: "https://ctd.ueh.edu.vn",
    keywords: ["ctd", "cong nghe", "thiet ke", "ai", "bit"],
    subItems: [
      { role: "Văn phòng trường", email: "thctd@ueh.edu.vn", phone: "ext 8003" },
    ],
  },
  {
    id: "isb",
    groupId: "colleges",
    name: "Trường Tài năng UEH.ISB",
    purpose: "Chương trình cử nhân/thạc sĩ quốc tế giảng dạy bằng tiếng Anh.",
    email: "tuyensinh@isb.edu.vn",
    phone: "(028) 3622 1818 · 0901 862 766",
    website: "https://isb.edu.vn",
    keywords: ["isb", "quoc te", "tai nang", "english"],
    subItems: [
      { role: "Tuyển sinh quốc tế", email: "admissions@isb.edu.vn", phone: "(028) 3930 5293" },
    ],
  },
  {
    id: "mekong",
    groupId: "colleges",
    name: "UEH Mekong (Phân hiệu Vĩnh Long)",
    purpose: "Cơ sở đào tạo và hỗ trợ người học khu vực ĐBSCL.",
    email: "phvl@ueh.edu.vn",
    phone: "(0270) 3823 359",
    address: "1B Nguyễn Trung Trực, P. Tân Hạnh, TP. Vĩnh Long",
    website: "https://www.ueh.edu.vn/vinh-long",
    keywords: ["mekong", "vinh long", "phan hieu", "phvl"],
    subItems: [
      { role: "Văn phòng Phân hiệu", email: "vanphong_phvl@ueh.edu.vn", phone: "(0270) 3823 359" },
      { role: "Phòng Đào tạo / QLĐT", email: "qldtsv_phvl@ueh.edu.vn", phone: "02703 877 879" },
      { role: "Tuyển sinh – Truyền thông", email: "ksv@ueh.edu.vn", phone: "(0270) 3823 443", note: "Zalo: 0899 002 939" },
      { role: "Tài chính – Kế toán", email: "tckt_phvl@ueh.edu.vn", phone: "(0270) 3878 328" },
    ],
  },
];
