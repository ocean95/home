import Cover from './Cover'

export default function SpotCard({ spot, onOpen }) {
  return (
    <button type="button" className="card" onClick={() => onOpen(spot.id)}>
      <Cover spot={spot} />
      <div className="card-main">
        <div className="sign"><span>{spot.name}</span></div>
        <div className="card-body">
          <span className="meta">{spot.region} {spot.place}</span>
          <span className="desc">{spot.desc}</span>
          <span className="cat">{spot.cat}</span>
        </div>
      </div>
    </button>
  )
}
