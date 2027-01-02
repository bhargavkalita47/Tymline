export function protect(vault,note){
  const {id,day,created,updated}=note
  const sealed=vault.seal(id,JSON.stringify(note))
  if(!sealed)throw Error('Unable to encrypt')
  return {id,day,created,updated,sealed,title:'',blocks:[]}
}
export function reveal(vault,row){
  const n=JSON.parse(vault.begin(row.id,row.sealed))
  if(!n||n.id!==row.id||!n.blocks?.length||n.sealed)throw Error('Invalid entry')
  return n
}
