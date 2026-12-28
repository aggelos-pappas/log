import type { GroupStepReply } from '../index'
import recordedJoins from './recordedJoins.json'

export const GROUP_URL = 'https://www.facebook.com/groups/4191018610937243/'

export const recordedGroupPage = (button = 'Join Group', extra: string[] = []): GroupStepReply => ({
  ok: true,
  url: GROUP_URL,
  title: '(4) Recommendations of Bethlehem, PA and Greater Lehigh Valley Region | Facebook',
  folder: 'steps/01_goto',
  interactive: [
    '- combobox "Search Facebook" [ref=e20]',
    '- link "17.3K members" [ref=e4515] [cursor=pointer]:',
    `- button "${button}" [ref=e4519] [cursor=pointer]:`,
    '- button "Share group" [ref=e4532] [cursor=pointer]:',
    '- button "Write something..." [ref=e4630] [cursor=pointer]:',
    ...extra
  ]
})

export const recordedAfterJoin = [
  '            - button [ref=e969] [cursor=pointer]:',
  '              - generic [ref=e970]:',
  '                - img [ref=e971]',
  '                - generic [ref=e974]: Joined',
  '                      - generic [ref=e647]:',
  '                        - textbox [ref=e1046]: <redacted>',
  '                        - generic: Submit your first comment…',
  '    - dialog "Participant questions" [ref=e1062]:',
  '      - generic [ref=e1065]:',
  '            - heading "Participant questions" [level=2] [ref=e1070]:',
  '              - generic [ref=e1071]: Participant questions',
  '            - button "Close" [active] [ref=e1074] [cursor=pointer]:',
  '                - generic [ref=e1092]: Recommendations of Bethlehem, PA and Greater Lehigh Valley Region',
  "                - generic [ref=e1094]: You're now a member of this public group.",
  '              - generic [ref=e1098]: Get started by submitting a request to participate',
  '              - generic [ref=e1108]: Group rules from the admins',
  '                - checkbox "I agree to the group rules" [ref=e1112] [cursor=pointer]',
  '                - generic [ref=e1114]: I agree to the group rules',
  '                  - generic [ref=e1118]: "1"',
  '                  - generic [ref=e1119]: Be kind and courteous',
  '                  - generic [ref=e1125]: "2"',
  '                  - generic [ref=e1126]: No hate speech or bullying',
  '              - button "Not Now" [ref=e1146] [cursor=pointer]:',
  '                - generic [ref=e1149]: Not Now',
  '              - button "Submit" [disabled] [ref=e1151]:',
  '                - generic [ref=e1154]: Submit',
  '    - button "New message" [ref=e739] [cursor=pointer]:'
].join('\n')

export function recordedJoinHar(group: keyof typeof recordedJoins.groups) {
  return {
    log: {
      entries: recordedJoins.groups[group].entries.map((e) => ({
        request: { postData: { text: `fb_api_req_friendly_name=${e.operation}` } },
        response: { status: e.status, content: { text: JSON.stringify({ data: e.data }) } }
      }))
    }
  }
}
