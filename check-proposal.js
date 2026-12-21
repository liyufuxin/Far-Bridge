'use strict';
// Use exactly the same parser, geometry rules and DXF round-trip as the workbench.
function checkProposal(raw,board,original,engine) {
  if(new TextEncoder().encode(raw).length>16000)throw Error('提案超过 16 KB');
  const candidate=engine.candidate(original,raw);
  const {results}=engine.solve(board,candidate.shell);
  return {passed:Object.values(results).every(x=>x.ok===true),results};
}
if(typeof module!=='undefined')module.exports=checkProposal;
