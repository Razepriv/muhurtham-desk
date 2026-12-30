export default {
  network: "muhurtham_desk", front: "desk_assistant", primary: "#8a1230",
  description: "Tell the desk about your wedding. It asks each vendor's own website, with your permission, and shows where they clash.",
  greeting: "Tell me your wedding date, guest count and muhurtham time, or use the sample wedding on this page. I can ask the four demo vendors, after you agree to each one, and then the page's own code checks where they clash.",
  samples: [
    "Ask all four vendors about our wedding and show me the clashes.",
    "What does our plan say now?",
    "We now expect 360 guests. What changes?",
    "Ask Semmaram Hall when our decorator can come in.",
    "Which clash should we settle first, and who do we call?",
    "Book the hall for us.",
  ],
  agentTools: ["get_plan", "update_plan", "check_clashes", "mark_agreed", "check_event"],
};
