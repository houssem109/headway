
const TrustSection = () => {
  const items = [
    "Personalized Guidance",
    "Organized Documents",
    "Clear Preparation Steps",
    "Student-Focused Support",
  ];

  return (
    <section className="border-y border-gray-200 bg-white px-6 py-8">
      <div className="mx-auto flex max-w-7xl flex-wrap justify-center gap-x-12 gap-y-5">
        {items.map((item) => (
          <div key={item} className="flex items-center gap-3">
            <span className="h-2 w-2 rounded-full bg-[#A6C66B]" />
            <span className="text-sm font-semibold text-[#173F32]">
              {item}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
};

export default TrustSection;
