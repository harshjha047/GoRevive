"use client";

const labels = { ram: 'RAM', gpu: 'Graphics', os: 'Operating system' };

export default function Configurator({ options, onChoose }) {
    return options.map(({ key, current, choices }) => (
        <fieldset key={key}>
            <legend className="mb-2 text-sm font-bold capitalize text-[#0B2136]">{labels[key] || key}</legend>
            <div className="flex flex-wrap gap-2">
                {choices.map(([label, variant]) => (
                    <button key={variant} type="button" aria-pressed={current === label}
                        onClick={() => { if (label !== current) onChoose(variant); }}
                        className="rounded-[10px] border px-4 py-2 text-sm font-semibold text-gray-700 hover:border-green-700 aria-pressed:border-green-800 aria-pressed:bg-green-50 aria-pressed:text-green-900">
                        {label || 'Not listed'}
                    </button>
                ))}
            </div>
        </fieldset>
    ));
}
