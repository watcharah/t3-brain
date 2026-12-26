import { init, mutate, pages } from "./wiki.mjs";
import fs from "node:fs";
init();
const marker = "/data/vault-initialized";
if (!fs.existsSync(marker)) {
  if (!pages().length) {
    mutate({
      title: "T3 Brain",
      category: "02-Projects",
      project: "t3-brain",
      body: "คลังความจำร่วมสำหรับ AI ใน T3 Code รันด้วย Podman Compose ที่ http://localhost:3300\n\nอ่าน [[03-Knowledge/Memory workflow|วิธีใช้งาน Memory]] และ [[05-Decisions/Markdown storage|เหตุผลที่เลือก Markdown]]",
    });
    mutate({
      title: "Markdown storage",
      category: "05-Decisions",
      project: "t3-brain",
      body: "ใช้ Obsidian Vault เป็นแหล่งข้อมูลหลักของ [[02-Projects/T3 Brain]] เพื่อให้แก้ไขและเชื่อมโยงไฟล์ได้โดยตรง เก็บประวัติการเปลี่ยนแปลงจาก Dashboard และ MCP ด้วย Git ในเครื่อง",
    });
    mutate({
      title: "Memory workflow",
      project: "t3-brain",
      body: "## การใช้งาน\n\n1. เพิ่มเอกสารต้นฉบับใน 06-Sources\n2. ให้ Agent ใช้ recall และสรุปเป็นข้อเสนอด้วย wiki_propose\n3. ตรวจทานและอนุมัติในหน้า Memory Review\n4. ใช้ wiki_lint ตรวจลิงก์ที่ขาด\n\nดู [[02-Projects/T3 Brain]] และ [[05-Decisions/Markdown storage]]",
    });
  }
  fs.writeFileSync(marker, "1");
}
