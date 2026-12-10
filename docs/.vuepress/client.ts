import { defineClientConfig } from "vuepress/client";
import AnimDiagram from "./components/AnimDiagram.vue";
import StudyProgress from "./components/StudyProgress.vue";
import StageQuiz from "./components/StageQuiz.vue";
import TutorialAIAssistant from "./components/TutorialAIAssistant.vue";
import ToyAgentLab from "./components/ToyAgentLab.vue";
import RoadmapMap from "./components/RoadmapMap.vue";
import SmartCSDemo from "./components/SmartCSDemo.vue";
import PythonRunner from "./components/PythonRunner.vue";
import ToyAgentStudio from "./components/ToyAgentStudio.vue";

export default defineClientConfig({
  enhance({ app }) {
    app.component("AnimDiagram", AnimDiagram);
    app.component("StudyProgress", StudyProgress);
    app.component("StageQuiz", StageQuiz);
    app.component("ToyAgentLab", ToyAgentLab);
    app.component("RoadmapMap", RoadmapMap);
    app.component("SmartCSDemo", SmartCSDemo);
    app.component("PythonRunner", PythonRunner);
    app.component("ToyAgentStudio", ToyAgentStudio);
  },
  rootComponents: [TutorialAIAssistant],
});
