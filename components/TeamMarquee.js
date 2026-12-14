'use client';

const TEAM = [
  { name: 'Abdallah M. Saeed', role: 'Founder & Performance Marketing Lead', image: '/team/member1.jpg' },
  { name: 'Shahd Y. Ibrahim', role: 'HR & SEO Specialist', image: '/team/member2.jpg' },
  { name: 'Aya Salah', role: 'Motion Graphics & AI Specialist', image: '/team/member3.jpg' },
  { name: 'Hazem Emad', role: 'Graphic Designer & Social Media Manager', image: '/team/member4.jpg' },
  { name: 'Iyad Omar', role: 'SEO & Keyword Research Specialist', image: '/team/member5.jpg' },
  { name: 'Ahmed Sabry', role: 'Company Blogger & Copywriter', image: '/team/member6.jpg' },
  { name: 'Norhan Abdallah', role: 'Video Editor & Motion Graphics Designer', image: '/team/member7.jpg' },
  { name: 'Shireen Hamza', role: 'Account Manager', image: '/team/member8.jpg' },
];

function Card({ person, hidden = false }) {
  return (
    <div
      className="team-card group w-52 flex-shrink-0 text-center sm:w-60"
      aria-hidden={hidden || undefined}
    >
      <div className="
        relative h-72 overflow-hidden rounded-2xl
        border border-[#FFA500]/50 bg-[#0D1317]
        shadow-xl shadow-black/40 transition-all duration-500
        group-hover:-translate-y-2 group-hover:border-[#00FFFF]
        group-hover:shadow-[0_15px_40px_rgba(0,255,255,0.18)]
        sm:h-80
      ">
        <div className="
          absolute inset-0 flex items-center justify-center
          bg-gradient-to-br from-[#121E26] via-[#0D1317] to-black
          text-7xl font-bold text-[#FFA500]
        ">
          {person.name.charAt(0)}
        </div>

        <img
          src={person.image}
          alt={hidden ? '' : person.name}
          loading={hidden ? 'lazy' : 'eager'}
          decoding="async"
          draggable="false"
          className="
            absolute inset-0 z-10 h-full w-full object-cover object-center
            transition-transform duration-700 ease-out
            group-hover:scale-110
          "
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />

        <div className="
          pointer-events-none absolute inset-0 z-20
          bg-gradient-to-t from-[#05080A]/90 via-transparent to-[#0D1317]/10
          opacity-70 transition-opacity duration-500
          group-hover:opacity-90
        " />

        <div className="
          pointer-events-none absolute bottom-0 left-0 right-0 z-30
          h-1 bg-gradient-to-r
          from-[#00FFFF] via-[#FFA500] to-[#00FFFF]
        " />

        <div className="absolute bottom-5 left-2 right-2 z-30">
          <h3 className="text-lg font-bold text-white">
            {person.name}
          </h3>
          <p className="mt-2 text-sm leading-5 text-gray-300">
            {person.role}
          </p>
        </div>
      </div>
    </div>
  );
}

export default function TeamMarquee() {
  const duplicatedTeam = [...TEAM, ...TEAM];

  return (
    <section className="relative w-full overflow-hidden bg-[#0D1317] py-12">
      <div className="mx-auto mb-10 max-w-3xl px-4 text-center">
        <p className="mb-3 text-sm font-semibold uppercase tracking-[0.3em] text-[#00FFFF]">
          Meet Our Team
        </p>
        <h2 className="text-3xl font-bold text-white sm:text-4xl">
          The Creative Minds Behind MeTime
        </h2>
        <p className="mt-3 text-gray-400">
          A passionate team turning ideas into creative experiences.
        </p>
      </div>

      <div className="relative overflow-hidden">
        <div className="team-marquee flex w-max gap-6 px-3">
          {duplicatedTeam.map((person, index) => (
            <Card
              key={`${person.name}-${index}`}
              person={person}
              hidden={index >= TEAM.length}
            />
          ))}
        </div>
      </div>

      <style jsx>{`
        .team-marquee {
          animation: marquee 45s linear infinite;
        }

        .team-marquee:hover {
          animation-play-state: paused;
        }

        @keyframes marquee {
          from {
            transform: translateX(0);
          }
          to {
            transform: translateX(-50%);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .team-marquee {
            animation: none;
          }
        }
      `}</style>
    </section>
  );
}