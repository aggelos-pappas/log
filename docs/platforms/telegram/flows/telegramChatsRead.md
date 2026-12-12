# Flow: `telegramChatsRead`

Open web.telegram.org, open two chats and read them, recording the internal API traffic with rea.

Built by `log flow fromInspect` from the recording `C:\Users\<name>\.logCli\runs\inspect\20261208T164204_mattTelegram` (account mattTelegram). Run it on any account with `log flow run telegramChatsRead --account <a> --live`, or over MCP as the tool `telegramFlowChatsRead` (rule 31).

## Params

None.

## Steps

| # | Step | Does | Confirmed by | Telegram must answer (rule 73) | Recorded |
| --- | --- | --- | --- | --- | --- |
| 1 | `s01_gotoa` | open `https://web.telegram.org/a/` | — | — | 01_gotoHttpsWebTelegram, 13469 ms, rea `ev_c8fb5adf0b0d362c75c89cd2a29105e6148e2e4eb980cd7ee2e0feebe970e6a9` |
| 2 | `s02_clickGoGettersGoGetters` | click link "go getters go getters Nov 23 You : tried todo inference gateway now making opensourced tools" | — | — | 03_clickE124, 6547 ms, rea `ev_35a4d7822aa0d1775c567674f10753d444fe1d1c6f856268fc7e9896dc48fd6a` |
| 3 | `s03_clickInfraclawInfraclawAug4` | click link "InfraClaw InfraClaw Aug 4 Video" | — | — | 05_clickE99, 18328 ms |

## Machine

```mermaid
stateDiagram-v2
  [*] --> s01_gotoa
  s01_gotoa --> s02_clickGoGettersGoGetters
  s01_gotoa --> failed
  s02_clickGoGettersGoGetters --> s03_clickInfraclawInfraclawAug4
  s02_clickGoGettersGoGetters --> failed
  s03_clickInfraclawInfraclawAug4 --> done
  s03_clickInfraclawInfraclawAug4 --> failed
  done --> [*]
```

## Related

- Up: [Telegram](../README.md) · [Telegram spec](../../../specs/telegram.md)
- [Telegram open](telegramOpen.md) · [Telegram web client](../webClient.md)
